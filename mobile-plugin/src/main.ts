import { Notice, Plugin } from "obsidian";
import { V500SettingTab } from "./settings-tab";
import { detectRuntimePlatform, isMobileRuntime } from "./platform";
import { PluginCatalogModal } from "./catalog-view";
import { SharedPolicyBackupPreviewModal, SharedPolicyPreviewModal } from "./shared-policy-view";
import { SharedPolicyManagerModal } from "./shared-policy-manager-view";

export default class CrossPlatformPluginManager extends Plugin {
  async onload(): Promise<void> {
    const openCatalogue = (): void => new PluginCatalogModal(this.app).open();
    this.addRibbonIcon("blocks", "Open V500 plugin catalogue", openCatalogue);
    this.addSettingTab(new V500SettingTab(this.app, this, openCatalogue));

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
      callback: () => new PluginCatalogModal(this.app).open(),
    });
  }
}
