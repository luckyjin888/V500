import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("V500 registers a named Obsidian settings tab alongside the ribbon entry", () => {
  const main = read("../src/main.ts");
  const settings = read("../src/settings-tab.ts");
  assert.match(main, /this\.addRibbonIcon\(/);
  assert.match(main, /text: "V", cls: "v500-ribbon-letter"/);
  assert.match(main, /getRightLeaf\(false\)/);
  assert.match(main, /getRightLeaf\(true\)/);
  assert.match(main, /previousLeaf\.detach\(\)/);
  assert.doesNotMatch(main, /getLeaf\("tab"\)/);
  assert.match(main, /this\.addSettingTab\(new V500SettingTab\(/);
  assert.match(settings, /extends PluginSettingTab/);
  assert.match(settings, /super\(app, plugin\)/);
  assert.match(settings, /icon = "blocks"/);
});

test("catalogue options expose safe project and optional resource links", () => {
  const view = read("../src/catalog-view.ts");
  for (const label of ["项目主页", "使用文档", "问题反馈", "更新日志", "复制分享链接", "捐赠作者"]) {
    assert.ok(view.includes(label), `missing options menu item: ${label}`);
  }
  assert.match(view, /parsed\.protocol === "https:"/);
  assert.match(view, /item\.win\.navigator\.clipboard/);
  assert.match(view, /openPluginLink\(upstreamUrl, item\.win\)/);
});

test("focused single-plugin install skips search and automatically inspects and verifies the selected release", () => {
  const view = read("../src/catalog-view.ts");
  assert.match(view, /this\.onlyPluginId \? null : contentEl\.createEl\("input"/);
  assert.match(view, /if \(this\.onlyPluginId\) releaseButton\.click\(\)/);
  assert.match(view, /if \(this\.onlyPluginId\) void verifyButton\.click\(\)/);
  assert.match(view, /if \(report\.verified && this\.onlyPluginId\) installButton\.click\(\)/);
  assert.match(view, /const confirmed = window\.confirm/);
});

test("resource hub exposes consent-gated local plugin state and version inventory", () => {
  const main = read("../src/main.ts");
  const hub = read("../src/resource-hub.ts");
  assert.match(main, /community-plugins\.json/);
  assert.match(main, /enabledValue\.includes\(pluginId\)/);
  assert.match(main, /adapter\.read\(manifestPath\)/);
  assert.match(main, /permission-required/);
  assert.match(hub, /本地安装状态/);
  assert.match(hub, /已安装 · 已启用/);
  assert.match(hub, /已安装 · 未启用/);
  assert.match(hub, /复制插件目录相对路径/);
});

test("plugin batch and knowledge-base acquisition expose byte-based progress", () => {
  const verifier = read("../src/release-verifier.ts");
  const plugins = read("../src/plugin-batch-install.ts");
  const knowledge = read("../src/knowledge-base-batch-import.ts");
  assert.match(verifier, /downloadedBytes/);
  assert.match(verifier, /onProgress\?\./);
  assert.match(plugins, /event\.downloadedBytes/);
  assert.match(plugins, /overallProgress\.value/);
  assert.match(knowledge, /plan\.progress\.value/);
  assert.match(knowledge, /totalDownloadedBytes/);
});

test("single-plugin install reports verified asset bytes and transaction stages", () => {
  const view = read("../src/catalog-view.ts");
  assert.match(view, /installProgress\.max = event\.totalBytes/);
  assert.match(view, /event\.downloadedBytes/);
  assert.match(view, /用户已确认；正在暂存/);
  assert.match(view, /正在备份现有插件文件并提交安装/);
  assert.match(view, /备份已保留，插件启用状态未改变/);
});

test("resource hub filters plugin cards by consent-gated local installation status", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /按本地插件安装状态筛选/);
  assert.match(hub, /installed-enabled/);
  assert.match(hub, /installed-disabled/);
  assert.match(hub, /not-installed/);
  assert.match(hub, /pluginInventoryCache/);
  assert.match(hub, /ensurePluginInventory/);
});

test("batch plugin and knowledge-base import support safe cancellation checkpoints", () => {
  const plugins = read("../src/plugin-batch-install.ts");
  const knowledge = read("../src/knowledge-base-batch-import.ts");
  assert.match(plugins, /cancelRequested/);
  assert.match(plugins, /cleanupStagedInstall\(stagingAdapter, staged\.files, staged\.stagingDirectory\)/);
  assert.match(plugins, /安装事务提交中，不可中断/);
  assert.match(plugins, /if \(index < selected\.length - 1 && !cancelRequested\)/);
  assert.match(plugins, /cancel\.disabled = false;\s*cancel\.setText\("取消后续安装"\)/);
  assert.match(knowledge, /cancelRequested/);
  assert.match(knowledge, /当前文件请求已结束，尚未写入此文件/);
  assert.match(knowledge, /已尝试清理本次创建内容/);
  assert.match(knowledge, /skipped \+= notStarted\.length/);
});

test("single-plugin installation supports cancellation before the commit boundary", () => {
  const view = read("../src/catalog-view.ts");
  assert.match(view, /cancelInstallRequested/);
  assert.match(view, /用户已取消；尚未写入插件目录/);
  assert.match(view, /暂存文件已清理/);
  assert.match(view, /安装事务提交中，不可中断/);
});

test("knowledge-base batch import is visibly disabled until bounded download is available", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /知识库一键导入暂不可用（安全限制）/);
  assert.match(hub, /acquire\.disabled = true/);
  assert.match(hub, /无法保证下载过程中的内存上限/);
});

test("plugin release metadata is rejected before binary download when any asset exceeds strict caps", () => {
  const inspector = read("../src/release-inspector.ts");
  const verifier = read("../src/release-verifier.ts");
  assert.match(inspector, /"main\.js": 4 \* 1024 \* 1024/);
  assert.match(inspector, /"styles\.css": 1 \* 1024 \* 1024/);
  assert.match(inspector, /const MAX_TOTAL_SIZE = 5 \* 1024 \* 1024/);
  assert.match(verifier, /asset exceeds the strict pre-download size policy/);
  assert.match(verifier, /Release assets exceed the 5 MiB total pre-download limit/);
});
