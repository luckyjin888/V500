import { Notice, Plugin } from "obsidian";
import { V500SettingTab } from "./settings-tab";
import { detectRuntimePlatform, isMobileRuntime } from "./platform";
import { PluginCatalogModal } from "./catalog-view";
import { PluginVersionManagerModal } from "./plugin-version-manager";
import { PluginBatchInstallModal } from "./plugin-batch-install";
import { KnowledgeBaseBatchImportModal, type KnowledgeBaseSource } from "./knowledge-base-batch-import";
import { ResourceHubView, V500_RESOURCE_HUB_VIEW, type ResourceHubState, type PluginInventoryRecord } from "./resource-hub";
import { SharedPolicyBackupPreviewModal, SharedPolicyPreviewModal } from "./shared-policy-view";
import { SharedPolicyManagerModal } from "./shared-policy-manager-view";

export default class CrossPlatformPluginManager extends Plugin {
  private resourceHubState: Partial<ResourceHubState> | undefined;

  async onload(): Promise<void> {
    try {
      const stored = await this.loadData();
      this.resourceHubState = stored && typeof stored === "object"
        ? (stored as Record<string, unknown>).resourceHub as Partial<ResourceHubState> | undefined
        : undefined;
    } catch (error) {
      new Notice(`V500 saved resource settings could not be loaded: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
    this.registerView(V500_RESOURCE_HUB_VIEW, (leaf) => new ResourceHubView(
      leaf,
      this.resourceHubState,
      async (state) => {
        const latest = await this.loadData();
        const next = latest && typeof latest === "object" ? { ...(latest as Record<string, unknown>) } : {};
        next.resourceHub = state;
        await this.saveData(next);
      },
      (pluginId) => { void this.openPluginVersionDetails(pluginId); },
      () => new PluginVersionManagerModal(
        this.app,
        (pluginId) => { void this.openPluginVersionDetails(pluginId); },
        () => this.hasPluginInventoryConsent(),
        (enabled) => this.setPluginInventoryConsent(enabled),
      ).open(),
      (pluginIds) => { void this.openPluginBatchInstaller(pluginIds); },
      (resources) => { this.openKnowledgeBaseBatchImporter(resources); },
      (pluginId) => this.readPluginInventory(pluginId),
    ));
    const openResourceHub = (): void => {
      void this.openResourceHub();
    };

    const ribbon = this.addRibbonIcon("blocks", "Open V500 resource hub", openResourceHub);
    ribbon.empty();
    const ribbonLetter = ribbon.createSpan({ text: "V", cls: "v500-ribbon-letter" });
    ribbonLetter.style.fontWeight = "800";
    ribbonLetter.style.fontSize = "18px";
    ribbonLetter.style.lineHeight = "1";
    ribbonLetter.style.display = "inline-flex";
    ribbonLetter.style.alignItems = "center";
    ribbonLetter.style.justifyContent = "center";
    this.addSettingTab(new V500SettingTab(this.app, this, openResourceHub));

    this.addCommand({
      id: "open-v500-resource-hub",
      name: "Open V500 resource hub",
      callback: openResourceHub,
    });

    this.addCommand({
      id: "show-device-platform",
      name: "Show current device platform",
      callback: () => {
        const platform = detectRuntimePlatform();
        const deviceClass = isMobileRuntime() ? "mobile" : "desktop";
        new Notice(`V500: ${platform} (${deviceClass})`);
      },
    });

    this.addCommand({
      id: "preview-shared-plugin-policy",
      name: "Preview shared plugin policy (read-only)",
      callback: () => new SharedPolicyPreviewModal(this.app).open(),
    });

    this.addCommand({
      id: "manage-shared-plugin-policy",
      name: "Manage shared plugin policy (save / restore)",
      callback: () => new SharedPolicyManagerModal(this.app).open(),
    });

    this.addCommand({
      id: "preview-shared-policy-backups",
      name: "Preview shared policy backups (read-only)",
      callback: () => new SharedPolicyBackupPreviewModal(this.app).open(),
    });
  }

  private async hasPluginInventoryConsent(): Promise<boolean> {
    const stored = await this.loadData();
    return Boolean(stored && typeof stored === "object"
      && (stored as Record<string, unknown>).allowCurrentVaultPluginInventory === true);
  }

  private async setPluginInventoryConsent(enabled: boolean): Promise<void> {
    const stored = await this.loadData();
    const next = stored && typeof stored === "object" ? { ...(stored as Record<string, unknown>) } : {};
    next.allowCurrentVaultPluginInventory = enabled;
    await this.saveData(next);
  }

  private async openPluginVersionDetails(pluginId: string): Promise<void> {
    try {
      if (!(await this.hasPluginInventoryConsent())) {
        new Notice("请先在插件更新与版本管理中授权检查当前 Vault 的插件安装状态；授权只读取 manifest.json，不会安装或启用插件。", 10000);
        new PluginVersionManagerModal(
          this.app,
          (selectedId) => { void this.openPluginVersionDetails(selectedId); },
          () => this.hasPluginInventoryConsent(),
          (enabled) => this.setPluginInventoryConsent(enabled),
        ).open();
        return;
      }
      const stored = await this.loadData();
      const root = stored && typeof stored === "object" ? stored as Record<string, unknown> : {};
      const rawLocks = root.pluginVersionLocks;
      const locks = rawLocks && typeof rawLocks === "object" ? rawLocks as Record<string, unknown> : {};
      const lockedVersion = typeof locks[pluginId] === "string" ? locks[pluginId] as string : null;
      new PluginCatalogModal(this.app, pluginId, lockedVersion, async (version) => {
        const latest = await this.loadData();
        const next = latest && typeof latest === "object" ? { ...(latest as Record<string, unknown>) } : {};
        const current = next.pluginVersionLocks && typeof next.pluginVersionLocks === "object"
          ? { ...(next.pluginVersionLocks as Record<string, unknown>) }
          : {};
        if (version) current[pluginId] = version;
        else delete current[pluginId];
        next.pluginVersionLocks = current;
        await this.saveData(next);
      }).open();
    } catch (error) {
      new Notice(`V500 版本管理无法打开：${error instanceof Error ? error.message : "未知错误"}`);
    }
  }

  private async readPluginInventory(pluginId: string): Promise<PluginInventoryRecord> {
    const configDir = this.app.vault.configDir;
    const path = `${configDir}/plugins/${pluginId}`;
    if (!(await this.hasPluginInventoryConsent())) {
      return { status: "permission-required", version: null, path };
    }
    try {
      const adapter = this.app.vault.adapter;
      const manifestPath = `${path}/manifest.json`;
      if (!(await adapter.exists(manifestPath))) {
        return { status: "not-installed", version: null, path };
      }
      const parsed: unknown = JSON.parse(await adapter.read(manifestPath));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { status: "invalid", version: null, path, detail: "manifest.json 不是有效对象。" };
      }
      const manifest = parsed as { id?: unknown; version?: unknown };
      if (manifest.id !== pluginId || typeof manifest.version !== "string" || !manifest.version.trim()) {
        return { status: "invalid", version: null, path, detail: "manifest.json 的插件 ID 或版本字段无效。" };
      }
      // Obsidian does not expose its runtime plugin manager inventory in the
      // public Plugin API. Read only the current Vault's standard enabled-ID
      // list rather than depending on undocumented app.plugins internals.
      const enabledPath = `${configDir}/community-plugins.json`;
      const enabledText = await adapter.exists(enabledPath) ? await adapter.read(enabledPath) : "[]";
      const enabledValue: unknown = JSON.parse(enabledText);
      if (!Array.isArray(enabledValue) || enabledValue.some((entry) => typeof entry !== "string")) {
        return { status: "error", version: manifest.version, path, detail: "community-plugins.json 格式无效，无法确认启用状态。" };
      }
      const enabled = enabledValue.includes(pluginId);
      return { status: enabled ? "installed-enabled" : "installed-disabled", version: manifest.version, path };
    } catch (error) {
      return { status: "error", version: null, path, detail: error instanceof Error ? error.message : "读取插件清单失败。" };
    }
  }

  private openKnowledgeBaseBatchImporter(resources: KnowledgeBaseSource[]): void {
    new KnowledgeBaseBatchImportModal(this.app, resources).open();
  }

  private async openPluginBatchInstaller(pluginIds: string[]): Promise<void> {
    try {
      const stored = await this.loadData();
      const root = stored && typeof stored === "object" ? stored as Record<string, unknown> : {};
      const rawLocks = root.pluginVersionLocks;
      const locks = rawLocks && typeof rawLocks === "object" ? rawLocks as Record<string, unknown> : {};
      const versionLocks: Record<string, string> = {};
      for (const [id, value] of Object.entries(locks)) if (typeof value === "string") versionLocks[id] = value;
      new PluginBatchInstallModal(this.app, pluginIds, versionLocks).open();
    } catch (error) {
      new Notice(`V500 批量安装无法打开：${error instanceof Error ? error.message : "未知错误"}`);
    }
  }

  private async openResourceHub(): Promise<void> {
    try {
      const stored = await this.loadData();
      this.resourceHubState = stored && typeof stored === "object"
        ? (stored as Record<string, unknown>).resourceHub as Partial<ResourceHubState> | undefined
        : undefined;
      const existing = this.app.workspace.getLeavesOfType(V500_RESOURCE_HUB_VIEW);
      const currentRightLeaf = this.app.workspace.getRightLeaf(false);
      const reusableRightLeaf = currentRightLeaf && existing.includes(currentRightLeaf)
        ? currentRightLeaf
        : null;
      const leaf = reusableRightLeaf ?? this.app.workspace.getRightLeaf(true);
      if (!leaf) throw new Error("Obsidian could not create the V500 right sidebar leaf.");
      await leaf.setViewState({ type: V500_RESOURCE_HUB_VIEW, active: true });
      if (!reusableRightLeaf) {
        for (const previousLeaf of existing) {
          if (previousLeaf !== leaf) previousLeaf.detach();
        }
      }
      this.app.workspace.revealLeaf(leaf);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      new Notice(`V500 resource hub could not open: ${message}`);
    }
  }
}
