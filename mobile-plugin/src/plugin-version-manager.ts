import { App, Modal } from "obsidian";
import pluginData from "../../shared/plugin-catalog.json";
import { inspectLatestRelease } from "./release-inspector";
import { compareStableVersions } from "./version-policy";

interface CatalogPlugin {
  id: string;
  name: string;
  upstream_url: string | null;
}

interface InstalledPlugin {
  id: string;
  name: string;
  version: string;
}

const catalog = pluginData as { plugins: CatalogPlugin[] };

export class PluginVersionManagerModal extends Modal {
  constructor(
    app: App,
    private readonly openPluginVersion: (pluginId: string) => void,
    private readonly getInventoryConsent: () => Promise<boolean>,
    private readonly saveInventoryConsent: (enabled: boolean) => Promise<void>,
  ) {
    super(app);
    this.modalEl.addClass("v500-plugin-version-manager");
  }

  onOpen(): void {
    void this.render();
  }

  private async readInstalledPlugins(): Promise<Map<string, InstalledPlugin>> {
    const root = `${this.app.vault.configDir}/plugins`;
    const installed = new Map<string, InstalledPlugin>();
    if (!(await this.app.vault.adapter.exists(root))) return installed;
    const entries = await this.app.vault.adapter.list(root);
    for (const id of entries.folders) {
      if (!id || id.startsWith(".") || id === "PluginManager" || id === "." || id === ".."
        || id.includes("/") || id.includes("\\") || id.includes(String.fromCharCode(0))) continue;
      try {
        const raw = await this.app.vault.adapter.read(`${root}/${id}/manifest.json`);
        const value: unknown = JSON.parse(raw);
        if (typeof value !== "object" || value === null || Array.isArray(value)) continue;
        const manifest = value as { id?: unknown; name?: unknown; version?: unknown };
        if (manifest.id !== id || typeof manifest.version !== "string" || !manifest.version.trim()) continue;
        const catalogEntry = catalog.plugins.find((plugin) => plugin.id === id);
        installed.set(id, {
          id,
          name: typeof manifest.name === "string" && manifest.name.trim() ? manifest.name : catalogEntry?.name || id,
          version: manifest.version.replace(/^v/, ""),
        });
      } catch {
        // Malformed or unreadable manifests are not reported as valid installed plugins.
      }
    }
    return installed;
  }

  private async render(): Promise<void> {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "V500 插件安装状态与版本管理" });
    contentEl.createEl("p", {
      text: "授权后仅扫描当前 Vault 的 Obsidian 插件目录，读取插件文件夹和 manifest.json 中的 ID、名称及版本。不读取笔记正文、data.json、API Key、Cookie 或第三方插件私有配置；不访问其他 Vault。",
      cls: "setting-item-description",
    });

    const permissionRow = contentEl.createDiv({ cls: "v500-plugin-inventory-permission" });
    const permissionLabel = permissionRow.createEl("label");
    const permission = permissionLabel.createEl("input", { type: "checkbox" });
    permission.checked = await this.getInventoryConsent();
    permissionLabel.createSpan({ text: " 允许 V500 检查当前 Vault 已安装的 Obsidian 插件及其版本" });
    permission.addEventListener("change", async () => {
      permission.disabled = true;
      try {
        await this.saveInventoryConsent(permission.checked);
        await this.render();
      } catch (error) {
        permission.checked = !permission.checked;
        permission.disabled = false;
        permissionRow.createEl("p", {
          text: `授权设置保存失败：${error instanceof Error ? error.message : "未知错误"}`,
          cls: "setting-item-description",
        });
      }
    });

    const list = contentEl.createDiv({ cls: "v500-plugin-version-list" });
    if (!permission.checked) {
      list.createEl("p", {
        text: "当前尚未授权。打开上方开关后，V500 才会读取当前 Vault 的插件清单；关闭开关会停止清单扫描。",
        cls: "setting-item-description",
      });
      return;
    }

    const refresh = contentEl.createEl("button", { text: "重新扫描当前 Vault" });
    refresh.addEventListener("click", () => { void this.render(); });
    list.createEl("p", { text: "正在扫描当前 Vault 的插件目录…", cls: "setting-item-description" });

    try {
      const installed = await this.readInstalledPlugins();
      list.empty();
      const knownInstalled = catalog.plugins.filter((plugin) => installed.has(plugin.id));
      const unknownInstalled = [...installed.values()].filter((plugin) => !catalog.plugins.some((entry) => entry.id === plugin.id));
      list.createEl("p", {
        text: `扫描完成：目录内识别到 ${installed.size} 个有效插件；其中 V500 目录收录 ${knownInstalled.length} 个，未收录 ${unknownInstalled.length} 个。已安装但未收录的插件只显示本地版本，不会自动检查或修改。`,
        cls: "setting-item-description",
      });

      const allRows = [...catalog.plugins].sort((a, b) => a.name.localeCompare(b.name));
      const rows = new Map<string, { status: HTMLElement; check: HTMLButtonElement; currentVersion: string | null }>();
      const checkAll = list.createEl("button", { text: "检查全部已登记插件的最新稳定版本" });
      for (const plugin of allRows) {
        const local = installed.get(plugin.id);
        const row = list.createDiv({ cls: "v500-plugin-version-row" });
        row.createEl("strong", { text: plugin.name });
        row.createEl("p", {
          text: local ? `已安装 · ID：${plugin.id} · 当前版本：${local.version}` : `未安装 · ID：${plugin.id}`,
          cls: "setting-item-description",
        });
        const status = row.createEl("p", {
          text: plugin.upstream_url ? "最新稳定版本：尚未检查" : "V500 尚未登记可验证的 GitHub 上游仓库，最新版本未知。",
          cls: "setting-item-description",
        });
        const actions = row.createDiv({ cls: "v500-resource-actions" });
        const check = actions.createEl("button", { text: "检查最新版本" });
        check.disabled = !plugin.upstream_url;
        check.addEventListener("click", () => {
          void this.checkOne(plugin, local?.version ?? null, status, check);
        });
        const install = actions.createEl("button", { text: local ? "查看版本 / 更新" : "查看详情 / 安装" });
        install.addEventListener("click", () => this.openPluginVersion(plugin.id));
        rows.set(plugin.id, { status, check, currentVersion: local?.version ?? null });
      }

      if (unknownInstalled.length > 0) {
        list.createEl("h3", { text: "已安装但未收录在 V500 目录中的插件" });
        for (const plugin of unknownInstalled) {
          const row = list.createDiv({ cls: "v500-plugin-version-row" });
          row.createEl("strong", { text: plugin.name });
          row.createEl("p", {
            text: `已安装 · ID：${plugin.id} · 当前版本：${plugin.version} · 最新版本：未知（V500 未登记上游）`,
            cls: "setting-item-description",
          });
        }
      }

      checkAll.addEventListener("click", async () => {
        checkAll.disabled = true;
        checkAll.setText("正在逐个检查…");
        try {
          for (const plugin of allRows) {
            const row = rows.get(plugin.id);
            if (plugin.upstream_url && row) await this.checkOne(plugin, row.currentVersion, row.status, row.check);
          }
        } finally {
          checkAll.disabled = false;
          checkAll.setText("检查全部已登记插件的最新稳定版本");
        }
      });
    } catch (error) {
      list.empty();
      list.createEl("p", {
        text: `无法读取当前 Vault 的插件目录：${error instanceof Error ? error.message : "未知错误"}。请确认 Obsidian 当前 Vault 文件权限。`,
      });
    }
  }

  private async checkOne(
    plugin: CatalogPlugin,
    currentVersion: string | null,
    status: HTMLElement,
    button: HTMLButtonElement,
  ): Promise<void> {
    if (!plugin.upstream_url) return;
    button.disabled = true;
    button.setText("检查中…");
    status.setText("正在从 V500 登记的 GitHub 仓库读取最新稳定 Release…");
    try {
      const latest = await inspectLatestRelease(plugin.upstream_url);
      if (!latest.version) throw new Error("Release version is unavailable.");
      if (!currentVersion) {
        status.setText(`最新稳定版本：${latest.version}。当前未安装；${latest.installable ? "可进入详情页完成安装前校验。" : "该 Release 缺少有效 SHA-256，不能安装。"}`);
        return;
      }
      const comparison = compareStableVersions(currentVersion, latest.version);
      if (comparison === null) {
        status.setText(`当前版本：${currentVersion} · 最新稳定版本：${latest.version}；无法比较版本号。`);
      } else if (comparison < 0) {
        status.setText(`发现更新：当前 ${currentVersion} → 最新稳定版本 ${latest.version}。${latest.installable ? "可进入详情页完成完整校验并确认更新。" : "该 Release 缺少有效 SHA-256，不能安装。"}`);
      } else if (comparison > 0) {
        status.setText(`本地版本 ${currentVersion} 高于最新稳定 Release ${latest.version}；可能是本地构建或预发布版本，不会自动降级。`);
      } else {
        status.setText(`已是最新稳定版本：${currentVersion}。`);
      }
    } catch (error) {
      status.setText(`检查失败：${error instanceof Error ? error.message : "未知错误"}`);
    } finally {
      button.disabled = false;
      button.setText("检查最新版本");
    }
  }

  onClose(): void {
    this.contentEl.empty();
    this.contentEl.addClass("v500-adminlte-modal");
  }
}
