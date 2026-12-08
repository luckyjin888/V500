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
  repository: string | null;
}

const catalog = pluginData as { plugins: CatalogPlugin[] };

export class PluginVersionManagerModal extends Modal {
  constructor(app: App, private readonly openPluginVersion: (pluginId: string) => void) {
    super(app);
    this.modalEl.addClass("v500-plugin-version-manager");
  }

  onOpen(): void {
    void this.render();
  }

  private async readInstalledPlugins(): Promise<InstalledPlugin[]> {
    const root = `${this.app.vault.configDir}/plugins`;
    if (!(await this.app.vault.adapter.exists(root))) return [];
    const entries = await this.app.vault.adapter.readdir(root);
    const installed: InstalledPlugin[] = [];
    for (const id of entries.folders) {
      if (id.startsWith(".") || id === "PluginManager") continue;
      if (!id || id === "." || id === ".." || id.includes("/") || id.includes("\\\\") || id.includes(String.fromCharCode(0))) continue;
      try {
        const raw = await this.app.vault.adapter.read(`${root}/${id}/manifest.json`);
        const value: unknown = JSON.parse(raw);
        if (typeof value !== "object" || value === null || Array.isArray(value)) continue;
        const manifest = value as { id?: unknown; name?: unknown; version?: unknown };
        if (manifest.id !== id || typeof manifest.version !== "string") continue;
        const catalogEntry = catalog.plugins.find((plugin) => plugin.id === id);
        installed.push({
          id,
          name: typeof manifest.name === "string" ? manifest.name : catalogEntry?.name || id,
          version: manifest.version.replace(/^v/, ""),
          repository: catalogEntry?.upstream_url || null,
        });
      } catch {
        // An unreadable or malformed manifest is not treated as an installable plugin.
      }
    }
    return installed.sort((a, b) => a.name.localeCompare(b.name));
  }

  private async render(): Promise<void> {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: "V500 插件更新与版本管理" });
    contentEl.createEl("p", {
      text: "扫描当前 Vault 的 Obsidian 插件目录。只读取各插件 manifest.json；不读取 data.json、API Key 或私有配置。",
      cls: "setting-item-description",
    });
    const refresh = contentEl.createEl("button", { text: "重新扫描当前 Vault" });
    const list = contentEl.createDiv({ cls: "v500-plugin-version-list" });
    refresh.addEventListener("click", () => { void this.render(); });
    list.createEl("p", { text: "正在扫描当前 Vault 的插件目录…" });
    try {
      const installed = await this.readInstalledPlugins();
      list.empty();
      if (installed.length === 0) {
        list.createEl("p", { text: "当前 Vault 没有找到可读取的已安装插件 manifest.json。" });
        return;
      }
      const summary = list.createEl("p", { cls: "setting-item-description" });
      summary.setText(`检测到 ${installed.length} 个已安装插件。只有 V500 已登记官方 GitHub 仓库的插件才能自动检查更新。`);
      const checkAll = list.createEl("button", { text: "检查全部可识别插件更新" });
      const rows = new Map<string, { status: HTMLElement; check: HTMLButtonElement }>();
      for (const plugin of installed) {
        const row = list.createDiv({ cls: "v500-plugin-version-row" });
        row.createEl("strong", { text: plugin.name });
        row.createEl("p", { text: `ID：${plugin.id} · 当前版本：${plugin.version}`, cls: "setting-item-description" });
        const status = row.createEl("p", {
          text: plugin.repository ? "尚未检查更新" : "V500 尚未登记此插件的官方 GitHub 仓库，无法自动判断更新。",
          cls: "setting-item-description",
        });
        const actions = row.createDiv({ cls: "v500-resource-actions" });
        const check = actions.createEl("button", { text: "检查更新" });
        check.disabled = !plugin.repository;
        check.addEventListener("click", () => { void this.checkOne(plugin, status, check); });
        if (plugin.repository) {
          const history = actions.createEl("button", { text: "历史版本 / 更新 / 回退" });
          history.addEventListener("click", () => this.openPluginVersion(plugin.id));
        }
        rows.set(plugin.id, { status, check });
      }
      checkAll.addEventListener("click", async () => {
        checkAll.disabled = true;
        checkAll.setText("正在逐个检查…");
        try {
          for (const plugin of installed) {
            const row = rows.get(plugin.id);
            if (plugin.repository && row) await this.checkOne(plugin, row.status, row.check);
          }
        } finally {
          checkAll.disabled = false;
          checkAll.setText("检查全部可识别插件更新");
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
    plugin: InstalledPlugin,
    status: HTMLElement,
    button: HTMLButtonElement,
  ): Promise<void> {
    if (!plugin.repository) return;
    button.disabled = true;
    button.setText("检查中…");
    status.setText("正在从登记的 GitHub 仓库读取最新稳定 Release…");
    try {
      const latest = await inspectLatestRelease(plugin.repository);
      if (!latest.version) throw new Error("Release version is unavailable.");
      const comparison = compareStableVersions(plugin.version, latest.version);
      if (comparison === null) {
        status.setText(`GitHub 最新版本：${latest.version}；无法比较版本号。`);
      } else if (comparison < 0) {
        status.setText(`发现更新：当前 ${plugin.version} → 最新 ${latest.version}。${latest.installable ? "可进入版本管理进行完整校验。" : "该 Release 缺少有效 SHA-256，不能安装。"}`);
      } else if (comparison > 0) {
        status.setText(`当前版本 ${plugin.version} 高于最新稳定 Release ${latest.version}；可能是本地/预发布版本，请勿自动降级。`);
      } else {
        status.setText(`已是最新稳定版本：${plugin.version}。`);
      }
    } catch (error) {
      status.setText(`检查失败：${error instanceof Error ? error.message : "未知错误"}`);
    } finally {
      button.disabled = false;
      button.setText("检查更新");
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}
