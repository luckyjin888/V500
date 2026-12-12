import { App, Modal, Notice, apiVersion } from "obsidian";
import pluginData from "../../shared/plugin-catalog.json";
import { detectRuntimePlatform } from "./platform";
import { inspectReleaseHistory } from "./release-inspector";
import { verifyReleaseAssets } from "./release-verifier";
import { buildInstallPlan } from "./install-transaction";
import { stageInstallPlan, createObsidianInstallStagingAdapter, cleanupStagedInstall } from "./install-staging";
import { commitStagedInstall, createObsidianInstallCommitAdapter } from "./install-commit";
import { getVersionChangeKind, canInstallLockedVersion } from "./version-policy";

interface PluginEntry {
  id: string;
  name: string;
  upstream_url: string | null;
  risk_level: string;
  platforms: Record<string, { status: "verified" | "declared_unverified" | "incompatible" | "unknown"; evidence: string }>;
}
const plugins = (pluginData as { plugins: PluginEntry[] }).plugins;

export class PluginBatchInstallModal extends Modal {
  constructor(app: App, private readonly selectedIds: string[], private readonly versionLocks: Record<string, string> = {}) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("v500-adminlte-modal");
    contentEl.createEl("h2", { text: "V500 批量安装插件" });
    contentEl.createEl("p", { text: `已选择 ${this.selectedIds.length} 个插件。V500 将按顺序逐个检查稳定 Release、平台证据、版本锁定、SHA-256 和 manifest；每个插件独立备份和提交。失败项不会阻止后续项目。插件私有设置、data.json 和启用状态不会被修改。`, cls: "setting-item-description" });
    const runtimeAtOpen = detectRuntimePlatform();
    const verifiedCount = this.selectedIds.map((id) => plugins.find((item) => item.id === id))
      .filter((plugin): plugin is PluginEntry => Boolean(plugin))
      .filter((plugin) => runtimeAtOpen === "ios"
        ? plugin.platforms.ios.status === "verified" && plugin.platforms.ipados.status === "verified"
        : runtimeAtOpen !== "linux" && runtimeAtOpen !== "other"
          && plugin.platforms[runtimeAtOpen]?.status === "verified").length;
    contentEl.createEl("p", {
      text: verifiedCount === 0
        ? `重要提示：当前目录中所选插件没有任何一个在本设备（${runtimeAtOpen}）具备已核验的兼容性证据。按照 V500 安全规则，它们会被跳过；不能仅凭 manifest 或 CI 结果强行安装。`
        : `当前设备已有 ${verifiedCount} 个所选插件具备已核验的平台兼容性证据，其余项目可能会被安全检查跳过。`,
      cls: "setting-item-description",
    });
    const results = contentEl.createDiv({ cls: "v500-batch-install-results" });
    const overallProgress = contentEl.createEl("progress", { attr: { max: "100", value: "0" } });
    const overallProgressText = contentEl.createEl("p", { text: `整体进度：0/${this.selectedIds.length} 个插件`, cls: "setting-item-description" });
    const selected = this.selectedIds.map((id) => plugins.find((item) => item.id === id)).filter((item): item is PluginEntry => Boolean(item));
    for (const plugin of selected) {
      const row = results.createDiv({ cls: "v500-batch-install-row" });
      row.createEl("strong", { text: plugin.name });
      row.createEl("p", { text: `风险等级：${plugin.risk_level}。高风险插件安装后仍不会自动启用。`, cls: "setting-item-description" });
      row.createEl("progress", { attr: { max: "100", value: "0" } });
      row.createEl("p", { text: "下载与校验尚未开始。", cls: "setting-item-description v500-install-progress-text" });
      row.createEl("p", { text: "等待安装", cls: "setting-item-description" });
    }
    const run = contentEl.createEl("button", { text: `确认并依次安装 ${selected.length} 个插件` });
    const cancel = contentEl.createEl("button", { text: "取消后续安装" });
    cancel.disabled = true;
    let cancelRequested = false;
    cancel.addEventListener("click", () => {
      cancelRequested = true;
      cancel.disabled = true;
      cancel.setText("已请求取消；等待当前安全步骤结束…");
    });
    run.disabled = selected.length === 0;
    run.addEventListener("click", async () => {
      const runtime = detectRuntimePlatform();
      if (runtime !== "windows" && runtime !== "macos" && runtime !== "ios" && runtime !== "android") {
        new Notice("当前运行环境不支持批量安装。", 8000);
        return;
      }
      const highRisk = selected.filter((plugin) => plugin.risk_level === "high");
      const names = selected.map((plugin) => plugin.name).join("、");
      if (!window.confirm(`即将按顺序安装以下 ${selected.length} 个插件到当前 Vault：${names}。每个插件会先完成兼容性和完整性检查，并单独备份。平台证据不足、版本锁定冲突或校验失败的项目会跳过；不会修改插件私有设置或启用状态。${highRisk.length ? `其中有 ${highRisk.length} 个高风险插件：${highRisk.map((plugin) => plugin.name).join("、")}。安装不会自动启用它们。` : ""}继续吗？`)) return;
      run.disabled = true;
      cancel.disabled = false;
      let success = 0;
      let skipped = 0;
      const rows = Array.from(results.children) as HTMLElement[];
      for (let index = 0; index < selected.length; index += 1) {
        if (cancelRequested) {
          const remaining = selected.length - index;
          skipped += remaining;
          overallProgress.value = Math.round((index / selected.length) * 100);
          overallProgressText.setText(`已安全取消：${index}/${selected.length} 个插件已处理，${remaining} 个未开始。`);
          break;
        }
        const plugin = selected[index];
        const row = rows[index];
        const progress = row.querySelector("progress") as HTMLProgressElement;
        const progressText = row.querySelector(".v500-install-progress-text") as HTMLElement;
        const status = row.createEl("p", { text: "正在检查 GitHub Release…", cls: "setting-item-description" });
        try {
          if (!plugin.upstream_url) throw new Error("V500 尚未登记官方 GitHub 仓库。");
          const history = await inspectReleaseHistory(plugin.upstream_url);
          const lock = this.versionLocks[plugin.id];
          const latest = history.find((release) => release.ok && release.installable && release.version
            && (!lock || release.version === lock));
          if (!latest) throw new Error(lock
            ? `已锁定版本 ${lock} 不在可校验的稳定 Release 列表中。`
            : "没有可校验的稳定 Release。");
          const planResult = await verifyReleaseAssets(latest, plugin.id, apiVersion, (event) => {
            if (event.totalBytes > 0) {
              progress.max = event.totalBytes;
              progress.value = Math.min(event.downloadedBytes, event.totalBytes);
            } else {
              progress.removeAttribute("value");
            }
            const sizeText = event.totalBytes > 0
              ? `${(event.downloadedBytes / 1024 / 1024).toFixed(2)} / ${(event.totalBytes / 1024 / 1024).toFixed(2)} MB`
              : `${(event.downloadedBytes / 1024 / 1024).toFixed(2)} MB · 总大小未知`;
            progressText.setText(`${event.phase === "verified" ? "已下载并校验" : event.phase === "failed" ? "下载 / 校验失败" : "下载中"}：${event.assetName} · ${sizeText} · ${event.completedAssets}/${event.totalAssets} 个文件${event.detail ? ` · ${event.detail}` : ""}`);
          });
          if (cancelRequested) throw new Error("用户请求取消；当前 Release 检查结束，尚未写入插件目录。");
          if (!planResult.verified || !planResult.verifiedAssets.length) throw new Error(`Release 校验失败：${planResult.reasons.join(" ")}`);
          const decision = await buildInstallPlan({
            pluginId: plugin.id,
            releaseVersion: latest.version || "",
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
            assets: planResult.verifiedAssets,
          });
          if (decision.status !== "ready") throw new Error(decision.reasons.join(" "));
          const target = `${this.app.vault.configDir}/plugins/${plugin.id}/manifest.json`;
          let currentVersion: string | null = null;
          const hasExistingManifest = await this.app.vault.adapter.exists(target);
          try {
            if (hasExistingManifest) {
              const parsed: unknown = JSON.parse(await this.app.vault.adapter.read(target));
              if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
                  && (parsed as { id?: unknown }).id === plugin.id
                  && typeof (parsed as { version?: unknown }).version === "string") {
                currentVersion = (parsed as { version: string }).version.replace(/^v/, "");
              }
            }
          } catch { /* malformed existing manifest is blocked below */ }
          if (hasExistingManifest && !currentVersion) throw new Error("当前插件 manifest.json 无法安全识别，已阻止覆盖。");
          const change = getVersionChangeKind(currentVersion, latest.version || "");
          if (change === "same") throw new Error(`已安装相同版本 ${latest.version}，无需重复安装。`);
          if (change === "unknown") throw new Error("无法安全比较当前版本，已跳过。");
          const lockDecision = canInstallLockedVersion(latest.version || "", lock ? { version: lock, lockedAt: "" } : null);
          if (!lockDecision.allowed) throw new Error(lockDecision.reason || "版本锁定阻止安装。");
          status.setText("下载和 SHA-256 校验通过，正在暂存并备份…");
          progressText.setText("Release 文件下载与 SHA-256 校验完成；接下来暂存、备份并写入插件目录。");
          const transactionId = globalThis.crypto.randomUUID().replace(/-/g, "");
          const stagingAdapter = createObsidianInstallStagingAdapter(this.app.vault.adapter);
          const staged = await stageInstallPlan({ adapter: stagingAdapter, plan: decision.plan, transactionId, confirmed: true });
          if (staged.status !== "staged") throw new Error(staged.status === "blocked" ? staged.reason : `${staged.reason} ${staged.leftoverPaths.join(", ")}`);
          if (cancelRequested) {
            await cleanupStagedInstall(stagingAdapter, staged.files, staged.stagingDirectory);
            throw new Error("用户请求取消；已清理暂存文件，未提交安装。");
          }
          status.setText("暂存文件校验通过，正在提交安装事务…");
          cancel.disabled = true;
          cancel.setText("安装事务提交中，不可中断");
          const committed = await commitStagedInstall(
            createObsidianInstallCommitAdapter(this.app.vault.adapter),
            decision.plan, staged.files, staged.stagingDirectory, transactionId, true, new Date().toISOString(),
          );
          if (committed.status !== "installed") {
            await cleanupStagedInstall(stagingAdapter, staged.files, staged.stagingDirectory);
            throw new Error(committed.status === "blocked" ? committed.reason : `${committed.reason}；回滚：${committed.rollback}；${committed.rollbackFailures.join(", ")}`);
          }
          const cleanup = await cleanupStagedInstall(stagingAdapter, staged.files, staged.stagingDirectory);
          status.setText(`安装成功：v${latest.version}；备份：${committed.backupDirectory}${cleanup.leftoverPaths.length ? `；暂存清理待检查：${cleanup.leftoverPaths.join(", ")}` : ""}`);
          progressText.setText("安装事务完成；插件仍保持原有启用状态。");
          success += 1;
        } catch (error) {
          status.setText(`跳过 / 失败：${error instanceof Error ? error.message : "未知错误"}`);
          skipped += 1;
          progressText.setText("本插件未完成；请查看上方失败原因。");
        }
        if (index < selected.length - 1 && !cancelRequested) {
          cancel.disabled = false;
          cancel.setText("取消后续安装");
        } else {
          cancel.disabled = true;
        }
        overallProgress.value = Math.round(((index + 1) / selected.length) * 100);
        overallProgressText.setText(`整体进度：${index + 1}/${selected.length} 个插件已处理 · 成功 ${success} · 跳过 / 失败 ${skipped}`);
      }
      const summary = results.createEl("p", { text: `批量任务完成：成功 ${success} 个，跳过或失败 ${skipped} 个。插件安装后可能需要在 Obsidian 插件设置中手动启用或重新加载。` });
      summary.addClass("v500-batch-install-summary");
      run.setText(cancelRequested ? "批量安装已取消" : "批量安装已完成");
      cancel.disabled = true;
      new Notice(`V500 批量安装完成：成功 ${success}，跳过 / 失败 ${skipped}。`, 12000);
    });
  }
}
