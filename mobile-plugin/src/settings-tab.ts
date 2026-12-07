import { App, Plugin, PluginSettingTab, Setting } from "obsidian";

export class V500SettingTab extends PluginSettingTab {
  private readonly openCatalogue: () => void;
  icon = "blocks";

  constructor(app: App, plugin: Plugin, openCatalogue: () => void) {
    super(app, plugin);
    this.openCatalogue = openCatalogue;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("插件目录")
      .setDesc("浏览 V500 插件目录，查看风险说明、平台兼容性证据和安装检查。")
      .addButton((button) => button
        .setButtonText("打开目录")
        .setCta()
        .onClick(() => this.openCatalogue()));

    new Setting(containerEl)
      .setName("产品信息")
      .setDesc("V500 是统一插件生态管理产品；此页面是 Obsidian 运行环境的适配入口。");
  }
}
