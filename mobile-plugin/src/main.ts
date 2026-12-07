import { Notice, Plugin } from "obsidian";
import { V500SettingTab } from "./settings-tab";
import { detectRuntimePlatform, isMobileRuntime } from "./platform";
import { PluginCatalogModal } from "./catalog-view";
import { ResourceHubModal, type ResourceHubState } from "./resource-hub";
import { SharedPolicyBackupPreviewModal, SharedPolicyPreviewModal } from "./shared-policy-view";
import { SharedPolicyManagerModal } from "./shared-policy-manager-view";

export default class CrossPlatformPluginManager extends Plugin {
  async onload(): Promise<void> {
    const openCatalogue = (): void => new PluginCatalogModal(this.app).open();
    const openResourceHub = (): void => {
      void this.openResourceHub();
    };

    this.addRibbonIcon("blocks", "Open V500 resource hub", openResourceHub);
    this.addSettingTab(new V500SettingTab(this.app, this, openResourceHub, openCatalogue));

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

    this.addCommand({
      id: "open-plugin-compatibility-catalogue",
      name: "Open plugin compatibility catalogue",
      callback: openCatalogue,
    });
  }

  private async openResourceHub(): Promise<void> {
    try {
      const stored = await this.loadData();
      const savedState = stored && typeof stored === "object"
        ? (stored as Record<string, unknown>).resourceHub as Partial<ResourceHubState> | undefined
        : undefined;

      const modal = new ResourceHubModal(this.app, savedState, async (state) => {
        const latest = await this.loadData();
        const next = latest && typeof latest === "object"
          ? { ...(latest as Record<string, unknown>) }
          : {};
        next.resourceHub = state;
        await this.saveData(next);
      });
      modal.open();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      new Notice(`V500 resource hub could not open: ${message}`);
    }
  }
}
