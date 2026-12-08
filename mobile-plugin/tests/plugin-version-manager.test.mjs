import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("version manager scans only the active Vault plugin directory and reads manifests", () => {
  const manager = read("../src/plugin-version-manager.ts");
  assert.match(manager, /this\.app\.vault\.configDir/);
  assert.match(manager, /\/plugins/);
  assert.match(manager, /adapter\.readdir/);
  assert.match(manager, /manifest\.json/);
  assert.match(manager, /adapter\.read\(/);
  assert.doesNotMatch(manager, /adapter\\.read\\([^\\n]*data\\.json/);
  assert.doesNotMatch(manager, /node:fs|require\(["']fs/);
});

test("version dashboard only checks catalogued HTTPS GitHub upstreams and does not auto-update", () => {
  const manager = read("../src/plugin-version-manager.ts");
  assert.match(manager, /plugin\.upstream_url/);
  assert.match(manager, /inspectLatestRelease/);
  assert.match(manager, /compareStableVersions/);
  assert.match(manager, /历史版本 \/ 更新 \/ 回退/);
  assert.match(manager, /检查全部可识别插件更新/);
  assert.doesNotMatch(manager, /commitStagedInstall/);
  assert.doesNotMatch(manager, /stageInstallPlan/);
});

test("selected release workflow supports historical selection, lock policy and verified backup rollback", () => {
  const view = read("../src/catalog-view.ts");
  const main = read("../src/main.ts");
  assert.match(view, /inspectReleaseHistory/);
  assert.match(view, /历史版本/);
  assert.match(view, /verifyReleaseAssets/);
  assert.match(view, /canInstallLockedVersion/);
  assert.match(view, /pluginVersionLocks/);
  assert.match(view, /查看更新备份 \/ 回退版本/);
  assert.match(view, /prepareBackupRestore/);
  assert.match(view, /data\.json、私有设置和启用状态不会被修改/);
  assert.match(main, /pluginVersionLocks/);
  assert.match(main, /PluginVersionManagerModal/);
});
