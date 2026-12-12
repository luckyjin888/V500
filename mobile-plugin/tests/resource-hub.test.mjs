import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("V500 resource hub covers every planned resource domain", () => {
  const catalog = JSON.parse(read("../../shared/resource-catalog.json"));
  const types = new Set(catalog.resources.map((resource) => resource.type));
  for (const type of [
    "knowledge-base",
    "obsidian-knowledge-base",
    "open-source-project",
    "ai-model-service",
    "software-tool",
    "workflow-agent",
    "dataset",
    "template-resource",
  ]) {
    assert.ok(types.has(type), `missing resource type: ${type}`);
  }
  assert.equal(catalog.ranking_policy, "seed_editorial_order_not_a_quality_score");
  assert.match(catalog.disclaimer, /质量评分|用户投票/);
});

test("resource records have stable IDs and safe official/source HTTPS links", () => {
  const catalog = JSON.parse(read("../../shared/resource-catalog.json"));
  const ids = new Set();
  for (const resource of catalog.resources) {
    assert.match(resource.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(!ids.has(resource.id), `duplicate resource id: ${resource.id}`);
    ids.add(resource.id);
    assert.match(resource.official_url, /^https:\/\//);
    assert.match(resource.source_url, /^https:\/\//);
    assert.ok(resource.rank_reason);
    assert.ok(resource.evidence_status);
  }
});

test("resource hub keeps personal ratings and notes local to V500 plugin data", () => {
  const main = read("../src/main.ts");
  const hub = read("../src/resource-hub.ts");
  assert.match(main, /this\.loadData\(\)/);
  assert.match(main, /this\.saveData\(next\)/);
  assert.match(hub, /不发送到 V500 服务器/);
  assert.match(hub, /仅本地保存/);
  assert.match(hub, /safeHttpsUrl/);
  assert.match(hub, /行业筛选/);
  assert.match(hub, /selectedIndustry/);
  assert.match(hub, /item\.industries\.includes/);
  assert.doesNotMatch(hub, /金融与量化|量化交易|QuantitativeOpenSourceLeaderboardModal/);
  assert.match(hub, /renderComparison/);
  assert.match(hub, /我的资源库/);
  assert.match(hub, /this\.showFavorites/);
  assert.match(hub, /最多选择 4 项资源/);
  assert.match(hub, /V500 独立评测：待评测/);
  assert.match(hub, /许可证来源/);
  assert.match(hub, /GitHub 社区数据/);
  assert.match(hub, /Stars/);
  assert.match(hub, /Release 下载量/);
  assert.match(hub, /刷新 GitHub 指标/);
  assert.match(hub, /requestUrl/);
  assert.match(hub, /repoData\.subscribers_count/);
  assert.doesNotMatch(hub, /repoData\.watchers_count/);
  assert.match(hub, /GitHub Watchers/);
  assert.match(hub, /repoResponse\.status < 200/);
  assert.match(hub, /releasesResponse\.status < 200/);
});

test("resource hub is the sole user-facing entry and plugin cards launch focused single-plugin installation", () => {
  const main = read("../src/main.ts");
  const settings = read("../src/settings-tab.ts");
  const hub = read("../src/resource-hub.ts");
  const installer = read("../src/catalog-view.ts");
  assert.match(main, /Open V500 resource hub/);
  assert.match(main, /registerView\(V500_RESOURCE_HUB_VIEW/);
  assert.match(main, /getRightLeaf\(true\)/);
  assert.doesNotMatch(main, /getLeaf\("tab"\)/);
  assert.match(hub, /extends ItemView/);
  assert.match(hub, /v500-referral-banner/);
  assert.match(hub, /币安邀请注册/);
  assert.match(hub, /币安官方核验/);
  assert.match(hub, /SP500/);
  assert.match(hub, /bsmkweb\\.net/);
  assert.match(hub, /official-verification/);
  assert.ok(hub.indexOf("v500-referral-banner") < hub.indexOf("v500-hero"), "referral banner must remain prominent above the hero search area");
  assert.match(hub, /noopener,noreferrer/);
  assert.doesNotMatch(main, /open-plugin-compatibility-catalogue/);
  assert.match(settings, /打开资源中心/);
  assert.doesNotMatch(settings, /打开插件目录/);
  assert.match(hub, /单独安装此插件/);
  assert.match(hub, /this\.openPluginInstaller\(item\.id\.slice\("plugin-"\.length\)\)/);
  assert.match(installer, /constructor\([\s\S]*private readonly onlyPluginId\?: string/);
  assert.match(installer, /plugin\.id === this\.onlyPluginId/);
});



test("resource hub exposes industry discovery and bounded comparison", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /行业筛选/);
  assert.match(hub, /按行业筛选资源/);
  assert.match(hub, /this\.selectedIndustry === "all"/);
  assert.match(hub, /item\.industries\.includes/);
  assert.match(hub, /最多选择 4 项资源/);
  assert.match(hub, /this\.compareIds\.length < 4/);
});

test("cross-type featured view does not claim a single cross-type quality rank", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /非跨类型排名/);
  assert.match(hub, /labels\[a\.type\]\.localeCompare/);
});


test("personal resource library can show only the current Vault's favorites", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /我的资源库/);
  assert.match(hub, /this\.showFavorites = !this\.showFavorites/);
  assert.match(hub, /!this\.showFavorites \|\| this\.state\.favorites\.includes/);
  assert.match(hub, /我的资源库还是空的/);
});

test("resource hub exposes a live GitHub Stars top-100 leaderboard", () => {
  const hub = read("../src/resource-hub.ts");
  const leaderboard = read("../src/github-stars-leaderboard.ts");
  assert.match(hub, /GitHub 全球 Stars 前 100/);
  assert.match(hub, /GithubStarsLeaderboardModal/);
  assert.match(leaderboard, /sort=stars&order=desc&per_page=100/);
  assert.match(leaderboard, /slice\(0, 100\)/);
  assert.match(leaderboard, /Stars 代表社区关注度/);
  assert.match(leaderboard, /许可证/);
  assert.match(leaderboard, /已归档/);
});

test("resource hub exposes the installed-plugin version dashboard as an internal resource service", () => {
  const hub = read("../src/resource-hub.ts");
  const main = read("../src/main.ts");
  const manager = read("../src/plugin-version-manager.ts");
  assert.match(hub, /插件更新与版本管理/);
  assert.match(hub, /openPluginUpdates/);
  assert.match(main, /new PluginVersionManagerModal/);
  assert.match(manager, /扫描当前 Vault/);
  assert.match(manager, /检查全部已登记插件的最新稳定版本/);
});


test("V500 native UI uses a responsive dashboard layout and excludes quantitative trading UI", () => {
  const hub = read("../src/resource-hub.ts");
  const styles = read("../../styles.css");
  assert.match(hub, /v500-topbar/);
  assert.match(hub, /v500-hero/);
  assert.match(hub, /v500-stat-grid/);
  assert.match(hub, /v500-quick-actions/);
  assert.match(hub, /v500-toolbar/);
  assert.match(styles, /\.v500-stat-grid/);
  assert.match(styles, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media \(max-width:650px\)/);
    assert.doesNotMatch(hub, /量化交易|QuantitativeOpenSourceLeaderboardModal|浏览量化交易资源/);
  assert.match(hub, /v500-referral-banner/);
  assert.match(hub, /币安邀请注册/);
  assert.match(hub, /v500-referral-banner/);
  assert.match(hub, /币安邀请注册/);
});
