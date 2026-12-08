import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("plugin inventory is opt-in and its consent is stored in V500 plugin data", () => {
  const main = read("../src/main.ts");
  const manager = read("../src/plugin-version-manager.ts");
  assert.match(main, /allowCurrentVaultPluginInventory/);
  assert.match(main, /hasPluginInventoryConsent/);
  assert.match(manager, /getInventoryConsent\(\)/);
  assert.match(manager, /if \(!permission\.checked\)/);
  assert.match(manager, /saveInventoryConsent\(permission\.checked\)/);
});

test("plugin inventory reads only the active Vault plugin folder and manifest metadata", () => {
  const manager = read("../src/plugin-version-manager.ts");
  assert.match(manager, /this\.app\.vault\.configDir/);
  assert.match(manager, /this\.app\.vault\.adapter\.list\(root\)/);
  assert.match(manager, /manifest\.id !== id/);
  assert.match(manager, /manifest\.version/);
  assert.doesNotMatch(manager, /data\.json/);
  assert.match(manager, /不读取笔记正文、data\.json、API Key、Cookie/);
});

test("catalogue shows installed and missing plugins and compares current with latest stable version", () => {
  const manager = read("../src/plugin-version-manager.ts");
  assert.match(manager, /未安装/);
  assert.match(manager, /当前版本/);
  assert.match(manager, /最新稳定版本/);
  assert.match(manager, /查看详情 \/ 安装/);
  assert.match(manager, /compareStableVersions/);
  assert.match(manager, /本地版本 .*高于最新稳定 Release/);
});

test("inventory does not change third-party enablement or private plugin settings", () => {
  const manager = read("../src/plugin-version-manager.ts");
  assert.doesNotMatch(manager, /community-plugins\.json/);
  assert.doesNotMatch(manager, /adapter\.(write|remove|rmdir|mkdir)/);
  assert.doesNotMatch(manager, /plugin:enable|plugin:disable/);
});
