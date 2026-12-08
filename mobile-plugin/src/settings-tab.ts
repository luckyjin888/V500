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

    new Setting(containerEl)
      .setName("V500 全生态资源中心")
      .setDesc("发现综合精选、知识库、开源项目、AI 模型、软件工具、工作流、数据集和模板；个人收藏、状态、评分和备注保存在当前 Vault。")
      .addButton((button) => button
        .setButtonText("打开资源中心")
        .setCta()
        .onClick(() => this.openResourceHub()));

        new Setting(containerEl)
      .setName("产品信息")
      .setDesc("V500 是统一数字资源生态平台；Obsidian 是 V500 的运行环境适配形态。个人评分和备注不会上传，也不会进入公共排行榜。");
  }
}
