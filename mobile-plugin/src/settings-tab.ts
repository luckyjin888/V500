import { App, Plugin, PluginSettingTab, Setting } from "obsidian";

export class V500SettingTab extends PluginSettingTab {
  private readonly openResourceHub: () => void;
  icon = "blocks";

  constructor(
    app: App,
    plugin: Plugin,
    openResourceHub: () => void,
  ) {
    super(app, plugin);
    this.openResourceHub = openResourceHub;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.addClass("v500-settings-panel");

    new Setting(containerEl)
      .setName("V500 全生态资源中心")
      .setDesc("发现插件、知识库、开源项目、AI 模型、软件工具、工作流、数据集和模板；个人收藏、状态、评分和备注保存在当前 Vault。")
      .addButton((button) => button
        .setButtonText("打开资源中心")
        .setCta()
        .onClick(() => this.openResourceHub()));

    new Setting(containerEl)
      .setName("产品信息")
      .setDesc("V500 是数字资源发现、评估、比较与管理工具；Obsidian 是 V500 的运行环境。个人评分和备注保存在当前 Vault，不会上传到 V500 服务器。");
  }
}
