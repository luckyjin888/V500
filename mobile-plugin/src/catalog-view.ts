import { Modal, App, Menu, Notice, apiVersion } from "obsidian";
import { assessInstallEligibility } from "./installation-policy";
import { detectRuntimePlatform } from "./platform";
import { inspectReleaseHistory, type ReleaseInspection } from "./release-inspector";
import { verifyReleaseAssets } from "./release-verifier";
import { canInstallLockedVersion, getVersionChangeKind } from "./version-policy";
import { prepareBackupRestore } from "./install-rollback";
import { buildInstallPlan } from "./install-transaction";
import { cleanupStagedInstall, createObsidianInstallStagingAdapter, stageInstallPlan } from "./install-staging";
import { commitStagedInstall, createObsidianInstallCommitAdapter } from "./install-commit";
import catalogData from "../../shared/plugin-catalog.json";

type CompatibilityStatus = "verified" | "declared_unverified" | "incompatible" | "unknown";
type PlatformKey = "windows" | "macos" | "ios" | "ipados" | "android";

interface CatalogPlugin {
  id: string;
  name: string;
  upstream_url: string | null;
  docs_url?: string | null;
  issues_url?: string | null;
  changelog_url?: string | null;
  funding_url?: string | null;
  manifest_is_desktop_only: boolean;
  risk_level: string;
  risk_notes: string[];
  platforms: Record<PlatformKey, { status: CompatibilityStatus; evidence: string }>;
}

interface PluginCatalog {
  catalog_version: number;
  generated_at: string;
  plugins: CatalogPlugin[];
}

const catalog = catalogData as PluginCatalog;

function safeHttpsUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function menuButtonHasItems(upstreamUrl: string | null, links: ReadonlyArray<{ url: string | null }>): boolean {
  return Boolean(upstreamUrl || links.some((entry) => entry.url));
}

function openPluginLink(url: string, win: Window): void {
  win.open(url, "_blank", "noopener,noreferrer");
}

const platformLabels: Record<PlatformKey, string> = {
  windows: "Windows",
  macos: "macOS",
  ios: "iOS",
  ipados: "iPadOS",
  android: "Android",
};

function statusLabel(status: CompatibilityStatus): string {
  switch (status) {
    case "verified": return "Verified";
    case "declared_unverified": return "Declared, not tested";
    case "incompatible": return "Incompatible";
    default: return "Unknown";
  }
}

export class PluginCatalogModal extends Modal {
  constructor(
    app: App,
    private readonly onlyPluginId?: string,
    private lockedVersion: string | null = null,
    private readonly onVersionLockChange?: (version: string | null) => Promise<void>,
  ) {
    super(app);
  }

  private async readInstalledVersion(pluginId: string): Promise<string | null> {
    const path = `${this.app.vault.configDir}/plugins/${pluginId}/manifest.json`;
    try {
      if (!(await this.app.vault.adapter.exists(path))) return null;
      const parsed: unknown = JSON.parse(await this.app.vault.adapter.read(path));
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
      const manifest = parsed as { id?: unknown; version?: unknown };
      if (manifest.id !== pluginId || typeof manifest.version !== "string") return null;
      return manifest.version.replace(/^v/, "");
    } catch {
      return null;
    }
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: this.onlyPluginId ? "V500 插件详情与单独安装" : "Plugin compatibility catalogue" });
    contentEl.createEl("p", {
      text: `Catalogue v${catalog.catalog_version} · Updated ${catalog.generated_at}`,
      cls: "setting-item-description",
    });
    contentEl.createEl("p", {
      text: "Compatibility is evidence-based. A plugin manifest that is not desktop-only does not prove that it works on a mobile device.",
      cls: "setting-item-description",
    });

    const search = this.onlyPluginId ? null : contentEl.createEl("input", {
      type: "search",
      placeholder: "Search plugins",
      attr: { "aria-label": "Search plugins" },
    });
    const list = contentEl.createDiv({ cls: "plugin-catalog-list" });

    const render = (query: string): void => {
      list.empty();
      const normalized = query.trim().toLowerCase();
      const matches = catalog.plugins.filter((plugin) =>
        (!this.onlyPluginId || plugin.id === this.onlyPluginId)
        && `${plugin.name} ${plugin.id}`.toLowerCase().includes(normalized),
      );

      if (matches.length === 0) {
        list.createEl("p", { text: this.onlyPluginId ? "该插件不在 V500 当前插件目录中，无法通过此安装流程安装。" : "No matching plugins." });
        return;
      }

      for (const plugin of matches) {
        const item = list.createDiv({ cls: "plugin-catalog-item" });
        item.createEl("h3", { text: plugin.name });
        item.createEl("p", {
          text: `Risk: ${plugin.risk_level} · Desktop-only: ${plugin.manifest_is_desktop_only ? "Yes" : "No (not proof of mobile support)"}`,
        });

        const statuses = item.createDiv({ cls: "plugin-catalog-platforms" });
        for (const platform of Object.keys(platformLabels) as PlatformKey[]) {
          const status = plugin.platforms[platform];
          statuses.createEl("p", {
            text: `${platformLabels[platform]}: ${statusLabel(status.status)}`,
            cls: "plugin-catalog-status",
          });
        }

        if (plugin.risk_notes.length > 0) {
          item.createEl("p", { text: `Notes: ${plugin.risk_notes.join(" ")}` });
        }
        const currentVersionEl = item.createEl("p", { text: "正在读取当前安装版本…", cls: "setting-item-description" });
        let installedVersion: string | null = null;
        void this.readInstalledVersion(plugin.id).then((version) => {
          installedVersion = version;
          currentVersionEl.setText(version ? `当前安装版本：${version}` : "当前 Vault 未检测到此插件，或无法读取其 manifest.json。");
        });
        const lockStatus = item.createEl("p", {
          text: this.lockedVersion ? `版本锁定：${this.lockedVersion}` : "版本锁定：未启用",
          cls: "setting-item-description",
        });
        const lockButton = item.createEl("button", { text: this.lockedVersion ? "解除版本锁定" : "锁定当前 / 所选版本" });
        lockButton.addEventListener("click", async () => {
          const next = this.lockedVersion ? null : (latestReleaseReport?.version || installedVersion);
          if (!next && !this.lockedVersion) {
            new Notice("尚未检测到当前版本或已选择的发行版本，无法锁定。");
            return;
          }
          try {
            await this.onVersionLockChange?.(next);
            this.lockedVersion = next;
            lockStatus.setText(next ? `版本锁定：${next}` : "版本锁定：未启用");
            lockButton.setText(next ? "解除版本锁定" : "锁定当前 / 所选版本");
            new Notice(next ? `已锁定 ${plugin.name} v${next}。` : "已解除版本锁定。");
          } catch (error) {
            new Notice(`版本锁定保存失败：${error instanceof Error ? error.message : "未知错误"}`);
          }
        });

        const backupsButton = item.createEl("button", { text: "查看更新备份 / 回退版本" });
        const backupsPanel = item.createDiv({ cls: "plugin-catalog-backups" });
        backupsButton.addEventListener("click", async () => {
          backupsButton.disabled = true;
          backupsButton.setText("读取备份…");
          backupsPanel.empty();
          try {
            const backupRoot = `PluginManager/install-backups/${plugin.id}`;
            const entries = await this.app.vault.adapter.list(backupRoot);
            if (entries.folders.length === 0) {
              backupsPanel.createEl("p", { text: "尚无可用的版本备份。" });
              return;
            }
            for (const transactionId of entries.folders) {
              if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(transactionId)) continue;
              const backupDirectory = `${backupRoot}/${transactionId}`;
              const backupManifestPath = `${backupDirectory}/backup-manifest.json`;
              try {
                const manifestText = await this.app.vault.adapter.read(backupManifestPath);
                const metadata: unknown = JSON.parse(manifestText);
                if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) continue;
                const records = (metadata as { files?: Array<{ name?: string }> }).files;
                if (!Array.isArray(records)) continue;
                const backupFiles: Record<string, Uint8Array> = {};
                for (const record of records) {
                  if (!record || !["manifest.json", "main.js", "styles.css"].includes(record.name || "")) continue;
                  backupFiles[record.name!] = new Uint8Array(await this.app.vault.adapter.readBinary(`${backupDirectory}/${record.name}`));
                }
                const backupRuntime = detectRuntimePlatform();
                if (backupRuntime !== "windows" && backupRuntime !== "macos" && backupRuntime !== "ios" && backupRuntime !== "android") {
                  backupsPanel.createEl("p", { text: "当前运行平台尚未接入安全回退流程。" });
                  continue;
                }
                const restore = await prepareBackupRestore({
                  pluginId: plugin.id,
                  configDir: this.app.vault.configDir,
                  runtimePlatform: backupRuntime,
                  platformEvidence: {
                    windows: plugin.platforms.windows.status,
                    macos: plugin.platforms.macos.status,
                    ios: plugin.platforms.ios.status,
                    ipados: plugin.platforms.ipados.status,
                    android: plugin.platforms.android.status,
                  },
                  obsidianApiVersion: apiVersion,
                  backupDirectory,
                  manifestText,
                  files: backupFiles,
                });
                const backupRow = backupsPanel.createDiv({ cls: "plugin-catalog-backup-row" });
                if (restore.status !== "ready") {
                  backupRow.createEl("p", { text: `${transactionId} · 不可恢复：${restore.reasons.join(" ")}` });
                  continue;
                }
                backupRow.createEl("p", { text: `备份版本：${restore.previousVersion} · ${transactionId}` });
                const restoreButton = backupRow.createEl("button", { text: `回退到 ${restore.previousVersion}` });
                restoreButton.addEventListener("click", async () => {
                  const runtime = detectRuntimePlatform();
                  if (runtime !== "windows" && runtime !== "macos" && runtime !== "ios" && runtime !== "android") {
                    new Notice("当前运行环境不支持此回退操作。", 8000);
                    return;
                  }
                  const lockDecision = canInstallLockedVersion(restore.previousVersion, this.lockedVersion ? { version: this.lockedVersion, lockedAt: "" } : null);
                  if (!lockDecision.allowed) {
                    new Notice(lockDecision.reason || "此插件已锁定版本；请先解除锁定再回退。", 10000);
                    return;
                  }
                  const confirmed = window.confirm(`将 ${plugin.name} 回退到 ${restore.previousVersion}？V500 会先备份当前允许管理的文件，再恢复该备份。插件 data.json、私有设置和启用状态不会被修改；可能需要手动重新加载插件。`);
                  if (!confirmed) return;
                  restoreButton.disabled = true;
                  try {
                    const transactionId = globalThis.crypto.randomUUID().replace(/-/g, "");
                    const staged = await stageInstallPlan({
                      adapter: createObsidianInstallStagingAdapter(this.app.vault.adapter),
                      plan: restore.plan,
                      transactionId,
                      confirmed: true,
                    });
                    if (staged.status !== "staged") {
                      new Notice(staged.status === "blocked" ? `回退已阻止：${staged.reason}` : `回退暂存失败：${staged.reason}`, 10000);
                      return;
                    }
                    const committed = await commitStagedInstall(
                      createObsidianInstallCommitAdapter(this.app.vault.adapter),
                      restore.plan, staged.files, staged.stagingDirectory, transactionId, true, new Date().toISOString(),
                    );
                    if (committed.status === "installed") {
                      const cleanup = await cleanupStagedInstall(createObsidianInstallStagingAdapter(this.app.vault.adapter), staged.files, staged.stagingDirectory);
                      installedVersion = restore.previousVersion;
                      currentVersionEl.setText(`当前安装版本：${installedVersion}`);
                      new Notice(`已回退到 ${restore.previousVersion}。当前版本备份保存在 ${committed.backupDirectory}。${cleanup.leftoverPaths.length ? " 暂存清理需检查：" + cleanup.leftoverPaths.join(", ") : ""}`, 12000);
                    } else if (committed.status === "blocked") {
                      new Notice(`回退已阻止：${committed.reason}`, 10000);
                    } else {
                      new Notice(`回退失败：${committed.reason}；回滚状态：${committed.rollback}；${committed.rollbackFailures.join(", ")}`, 12000);
                    }
                  } catch (error) {
                    new Notice(`回退失败：${error instanceof Error ? error.message : "未知错误"}`, 10000);
                  } finally {
                    restoreButton.disabled = false;
                  }
                });
              } catch (error) {
                backupsPanel.createEl("p", { text: `${transactionId} · 备份读取失败：${error instanceof Error ? error.message : "未知错误"}` });
              }
            }
          } catch {
            backupsPanel.createEl("p", { text: "没有找到 V500 管理的备份，或当前 Obsidian 不允许读取该目录。" });
          } finally {
            backupsButton.disabled = false;
            backupsButton.setText("查看更新备份 / 回退版本");
          }
        });

        const preflight = item.createEl("button", { text: "Check install eligibility" });
        preflight.addEventListener("click", () => {
          const decision = assessInstallEligibility(plugin, detectRuntimePlatform());
          if (decision.eligible) {
            new Notice("Preflight passed. This is not an installation; release integrity and manifest checks are still required.");
          } else {
            new Notice(`Installation blocked: ${decision.reasons.join(" ")}`, 10000);
          }
        });

        const releaseButton = item.createEl("button", { text: "检查更新 / 查看历史版本" });
        const releaseDetails = item.createDiv({ cls: "plugin-catalog-release" });
        const installProgress = item.createEl("progress", { attr: { max: "100", value: "0" } });
        const installProgressText = item.createEl("p", { text: "安装进度：等待检查发行文件。", cls: "setting-item-description" });
        const cancelInstallButton = item.createEl("button", { text: "取消安装" });
        cancelInstallButton.disabled = true;
        let cancelInstallRequested = false;
        cancelInstallButton.addEventListener("click", () => {
          cancelInstallRequested = true;
          cancelInstallButton.disabled = true;
          cancelInstallButton.setText("已请求取消；等待当前安全步骤结束…");
        });
        let latestReleaseReport: ReleaseInspection | null = null;
        let releaseHistory: ReleaseInspection[] = [];
        let latestVerifiedAssets: Awaited<ReturnType<typeof verifyReleaseAssets>> | null = null;
        const versionSelect = item.createEl("select", { attr: { "aria-label": `${plugin.name} 历史版本` } });
        versionSelect.disabled = true;
        versionSelect.createEl("option", { value: "", text: "先检查 GitHub 版本历史" });
        versionSelect.addEventListener("change", () => {
          latestReleaseReport = releaseHistory.find((release) => release.tag === versionSelect.value) || null;
          latestVerifiedAssets = null;
          installButton.disabled = true;
          renderSelectedRelease();
        });
        const renderSelectedRelease = (): void => {
          releaseDetails.empty();
          if (!latestReleaseReport) return;
          const release = latestReleaseReport;
          const changeKind = getVersionChangeKind(installedVersion, release.version || "");
          const changeLabel = changeKind === "update" ? "可更新" : changeKind === "downgrade" ? "历史版本 / 降级" : changeKind === "same" ? "已安装此版本" : changeKind === "install" ? "尚未安装" : "版本关系未知";
          releaseDetails.createEl("p", { text: `${release.name || release.tag} · ${release.publishedAt || "发布日期未知"} · ${changeLabel}` });
          const releaseLink = safeHttpsUrl(release.htmlUrl);
          if (releaseLink) releaseDetails.createEl("a", { text: "GitHub Release 页面", attr: { href: releaseLink, target: "_blank", rel: "noopener noreferrer" } });
          if (release.notes) releaseDetails.createEl("p", { text: release.notes.slice(0, 4000), cls: "setting-item-description" });
          for (const asset of release.assets) {
            releaseDetails.createEl("p", { text: `${asset.name} · ${asset.size.toLocaleString()} bytes · ${asset.digestVerified ? "SHA-256 已发布" : "缺少有效 SHA-256"}` });
          }
          if (!release.ok || !release.installable) releaseDetails.createEl("p", { text: `此版本不可安装：${release.reasons.join(" ")}`, cls: "setting-item-description" });
        };
        releaseButton.addEventListener("click", async () => {
          if (!plugin.upstream_url) {
            new Notice("Release inspection blocked: no upstream repository URL.");
            return;
          }
          releaseButton.disabled = true;
          releaseButton.setText("Inspecting release…");
          releaseDetails.empty();
          latestVerifiedAssets = null;
          try {
            releaseHistory = await inspectReleaseHistory(plugin.upstream_url);
            versionSelect.empty();
            if (releaseHistory.length === 0) {
              versionSelect.createEl("option", { value: "", text: "没有可用的稳定发行版本" });
              versionSelect.disabled = true;
              latestReleaseReport = null;
              new Notice("GitHub 没有返回已发布的稳定版本。", 8000);
            } else {
              versionSelect.disabled = false;
              for (const release of releaseHistory) {
                versionSelect.createEl("option", { value: release.tag || "", text: `${release.version || release.tag}${release.installable ? "" : "（不可验证）"}` });
              }
              latestReleaseReport = releaseHistory[0];
              versionSelect.value = latestReleaseReport.tag || "";
              renderSelectedRelease();
              new Notice(`已读取 ${releaseHistory.length} 个稳定历史版本；预发布和草稿版本不参与安装。`);
              if (this.onlyPluginId) void verifyButton.click();
            }
          } catch (error) {
            const message = error instanceof Error ? error.message : "Unknown release inspection error.";
            releaseDetails.createEl("p", { text: message });
            new Notice(`Release inspection failed: ${message}`, 10000);
          } finally {
            releaseButton.disabled = false;
            releaseButton.setText("检查更新 / 查看历史版本");
          }
        });

        const verifyButton = item.createEl("button", { text: "Verify downloaded release files" });
        verifyButton.addEventListener("click", async () => {
          if (!latestReleaseReport) {
            new Notice("请先检查 GitHub 版本历史并选择一个版本。");
            return;
          }
          verifyButton.disabled = true;
          verifyButton.setText("Verifying assets…");
          try {
            const report = await verifyReleaseAssets(
              latestReleaseReport,
              plugin.id,
              apiVersion,
              (event) => {
                if (event.totalBytes > 0) {
                  installProgress.max = event.totalBytes;
                  installProgress.value = Math.min(event.downloadedBytes, event.totalBytes);
                } else {
                  installProgress.removeAttribute("value");
                }
                const sizeText = event.totalBytes > 0
                  ? `${event.downloadedBytes.toLocaleString()} / ${event.totalBytes.toLocaleString()} 字节`
                  : `${event.downloadedBytes.toLocaleString()} 字节 · 总大小未知`;
                installProgressText.setText(`发行文件${event.phase === "verified" ? "已校验" : event.phase === "failed" ? "校验失败" : "下载中"}：${event.assetName} · ${sizeText} · ${event.completedAssets}/${event.totalAssets}${event.detail ? ` · ${event.detail}` : ""}`);
              },
            );
            latestVerifiedAssets = report.verified ? report : null;
            if (report.verified) installProgressText.setText("发行文件下载和 SHA-256 校验完成；等待用户确认安装。");
            installButton.disabled = !report.verified;
            releaseDetails.createEl("p", {
              text: report.verified
                ? `Verified manifest ${report.manifest?.id} v${report.manifest?.version}; no vault files were changed.`
                : `Asset verification blocked: ${report.reasons.join(" ")}`,
            });
            new Notice(report.verified
              ? "Release bytes and manifest verified."
              : "Release verification failed; installation remains blocked.", 10000);
            // A focused single-plugin flow performs the same verified install automatically;
            // the native confirmation dialog remains the final user authorization gate.
            if (report.verified && this.onlyPluginId) installButton.click();
          } catch (error) {
            const message = error instanceof Error ? error.message : "Unknown asset verification error.";
            releaseDetails.createEl("p", { text: message });
            new Notice(`Asset verification failed: ${message}`, 10000);
          } finally {
            verifyButton.disabled = false;
            verifyButton.setText("Verify downloaded release files");
          }
        });

        const installButton = item.createEl("button", { text: "安装所选版本" });
        installButton.disabled = true;
        installButton.addEventListener("click", async () => {
          if (!latestReleaseReport || !latestVerifiedAssets?.verified || !latestVerifiedAssets.verifiedAssets.length) {
            new Notice("Inspect and verify release files before installing.");
            return;
          }
          const lockDecision = canInstallLockedVersion(latestReleaseReport.version || "", this.lockedVersion ? { version: this.lockedVersion, lockedAt: "" } : null);
          if (!lockDecision.allowed) {
            new Notice(lockDecision.reason || "此插件已锁定版本。", 10000);
            return;
          }
          const changeKind = getVersionChangeKind(installedVersion, latestReleaseReport.version || "");
          if (changeKind === "same") {
            new Notice("当前已经安装此版本，无需重复安装。");
            return;
          }
          if (changeKind === "unknown") {
            new Notice("无法安全比较当前版本与目标版本，已阻止安装。", 10000);
            return;
          }
          const runtime = detectRuntimePlatform();
          if (runtime !== "windows" && runtime !== "macos" && runtime !== "ios" && runtime !== "android") {
            new Notice("This runtime platform is not supported by the installation workflow.", 8000);
            return;
          }
          const result = await buildInstallPlan({
            pluginId: plugin.id,
            releaseVersion: latestReleaseReport.version ?? "",
            obsidianApiVersion: apiVersion,
            runtimePlatform: runtime,
            platformEvidence: {
              windows: plugin.platforms.windows.status,
              macos: plugin.platforms.macos.status,
              ios: plugin.platforms.ios.status,
              ipados: plugin.platforms.ipados.status,
              android: plugin.platforms.android.status,
            },
            configDir: this.app.vault.configDir,
            assets: latestVerifiedAssets.verifiedAssets,
          });
          if (result.status !== "ready") {
            new Notice("Installation blocked: " + result.reasons.join(" "), 10000);
            return;
          }
          const transactionId = globalThis.crypto.randomUUID().replace(/-/g, "");
          const confirmed = window.confirm(
            (changeKind === "downgrade" ? "Downgrade " : "Install/update ") + plugin.name + " from " + (installedVersion || "not installed") + " to v" + result.plan.releaseVersion + " on " + runtime + "? Existing manifest/main/styles files will be backed up and verified before replacement. Plugin settings/data and enabled state will not be changed. Manual enable/reload may be required.",
          );
          if (!confirmed) return;
          installButton.disabled = true;
          cancelInstallRequested = false;
          cancelInstallButton.disabled = false;
          cancelInstallButton.setText("取消安装");
          installButton.setText("Staging verified files…");
          installProgressText.setText("用户已确认；正在暂存并逐文件校验安装文件。");
          try {
            if (cancelInstallRequested) {
              installProgressText.setText("用户已取消；尚未写入插件目录。");
              return;
            }
            const staged = await stageInstallPlan({
              adapter: createObsidianInstallStagingAdapter(this.app.vault.adapter),
              plan: result.plan,
              transactionId,
              confirmed: true,
            });
            if (staged.status !== "staged") {
              new Notice(staged.status === "blocked" ? "Installation blocked: " + staged.reason : "Staging failed: " + staged.reason + ". Leftovers: " + staged.leftoverPaths.join(", "), 10000);
              return;
            }
            if (cancelInstallRequested) {
              const cleanup = await cleanupStagedInstall(createObsidianInstallStagingAdapter(this.app.vault.adapter), staged.files, staged.stagingDirectory);
              installProgressText.setText("用户已取消；暂存文件已清理" + (cleanup.leftoverPaths.length ? "，残留路径：" + cleanup.leftoverPaths.join(", ") : "。"));
              return;
            }
            cancelInstallButton.disabled = true;
            cancelInstallButton.setText("安装事务提交中，不可中断");
            installButton.setText("Installing with backup…");
            installProgressText.setText("暂存校验完成；正在备份现有插件文件并提交安装。");
            const committed = await commitStagedInstall(
              createObsidianInstallCommitAdapter(this.app.vault.adapter),
              result.plan, staged.files, staged.stagingDirectory, transactionId, true, new Date().toISOString(),
            );
            if (committed.status === "installed") {
              const cleanup = await cleanupStagedInstall(
                createObsidianInstallStagingAdapter(this.app.vault.adapter),
                staged.files,
                staged.stagingDirectory,
              );
              const cleanupNote = cleanup.leftoverPaths.length > 0
                ? " Temporary staging cleanup needs attention: " + cleanup.leftoverPaths.join(", ")
                : " Temporary staging files cleaned up.";
              installedVersion = result.plan.releaseVersion;
              installProgressText.setText("安装完成；备份已保留，插件启用状态未改变。");
              currentVersionEl.setText(`当前安装版本：${installedVersion}`);
              new Notice((changeKind === "downgrade" ? "已回退 " : "已安装 ") + plugin.name + " v" + result.plan.releaseVersion + ". Backup retained at " + committed.backupDirectory + ". Plugin enablement was not changed." + cleanupNote, 12000);
              releaseDetails.createEl("p", { text: "Installed " + result.plan.releaseVersion + "; backup retained at " + committed.backupDirectory + ". Enable/reload manually if needed." + cleanupNote });
            } else if (committed.status === "blocked") {
              installProgressText.setText("安装被阻止：" + committed.reason);
              new Notice("Installation blocked: " + committed.reason, 10000);
            } else {
              installProgressText.setText("安装失败：" + committed.reason + "；回滚：" + committed.rollback);
              new Notice("Installation failed: " + committed.reason + ". Rollback: " + committed.rollback + ". Backup: " + committed.backupDirectory + ". " + committed.rollbackFailures.join(", "), 12000);
            }
          } catch (error) {
            installProgressText.setText("安装失败：" + (error instanceof Error ? error.message : "未知错误"));
            new Notice("Installation failed: " + (error instanceof Error ? error.message : "unknown error"), 10000);
          } finally {
            cancelInstallButton.disabled = true;
            cancelInstallButton.setText("取消安装");
            installButton.disabled = false;
            installButton.setText("安装所选版本");
          }
        });
        const upstreamUrl = safeHttpsUrl(plugin.upstream_url);
        const optionsButton = item.createEl("button", {
          text: "选项",
          attr: { "aria-label": `更多选项：${plugin.name}` },
        });
        optionsButton.addEventListener("click", (event) => {
          const menu = new Menu();
          if (upstreamUrl) {
            menu.addItem((entry) => entry
              .setTitle("项目主页")
              .setIcon("external-link")
              .onClick(() => openPluginLink(upstreamUrl, item.win)));
          }
          const optionalLinks = [
            { url: safeHttpsUrl(plugin.docs_url), title: "使用文档", icon: "book-open" },
            { url: safeHttpsUrl(plugin.issues_url), title: "问题反馈", icon: "bug" },
            { url: safeHttpsUrl(plugin.changelog_url), title: "更新日志", icon: "history" },
            { url: safeHttpsUrl(plugin.funding_url), title: "捐赠作者", icon: "heart" },
          ] as const;
          for (const entry of optionalLinks) {
            if (!entry.url) continue;
            menu.addItem((menuItem) => menuItem
              .setTitle(entry.title)
              .setIcon(entry.icon)
              .onClick(() => openPluginLink(entry.url!, item.win)));
          }
          if (upstreamUrl) {
            menu.addSeparator();
            menu.addItem((entry) => entry
              .setTitle("复制分享链接")
              .setIcon("copy")
              .onClick(async () => {
                try {
                  if (!item.win.navigator.clipboard?.writeText) throw new Error("Clipboard API unavailable");
                  await item.win.navigator.clipboard.writeText(upstreamUrl);
                  new Notice("已复制项目链接。");
                } catch {
                  new Notice("当前设备未提供可用的剪贴板权限，请打开项目主页后复制地址。", 8000);
                }
              }));
          }
          if (menuButtonHasItems(upstreamUrl, optionalLinks)) {
            menu.showAtMouseEvent(event);
          } else {
            new Notice("此插件暂未提供可用的项目链接。");
          }
        });
        // A card-level single-plugin entry already identifies the target. Start release
        // discovery automatically instead of asking the user to search or press extra buttons.
        if (this.onlyPluginId) releaseButton.click();
      }
    };

    search?.addEventListener("input", () => render(search.value));
    render("");
  }

  onClose(): void {
    this.contentEl.empty();
    this.contentEl.addClass("v500-adminlte-modal");
  }
}
