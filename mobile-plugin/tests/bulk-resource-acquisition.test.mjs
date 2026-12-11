import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("resource hub supports select-all and individual selection for plugins and knowledge bases", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /全选当前筛选结果/);
  assert.match(hub, /取消全选/);
  assert.match(hub, /selectedResourceIds/);
  assert.match(hub, /item\.type === "plugin" \|\| item\.type === "knowledge-base"/);
  assert.match(hub, /一次性安装所选插件/);
  assert.match(hub, /知识库一键导入暂不可用（安全限制）/);
  assert.match(hub, /acquire\.disabled = true/);
  assert.match(hub, /批量打开来源网页/);
});

test("batch plugin installer reuses verified per-plugin transaction and continues after failures", () => {
  const batch = read("../src/plugin-batch-install.ts");
  assert.match(batch, /inspectReleaseHistory/);
  assert.match(batch, /verifyReleaseAssets/);
  assert.match(batch, /buildInstallPlan/);
  assert.match(batch, /stageInstallPlan/);
  assert.match(batch, /commitStagedInstall/);
  assert.match(batch, /for \(let index = 0; index < selected.length; index \+= 1\)/);
  assert.match(batch, /跳过 \/ 失败/);
  assert.match(batch, /versionLocks/);
  assert.match(batch, /data\.json 和启用状态不会被修改/);
});

test("batch installer is wired through the single V500 resource hub entry", () => {
  const main = read("../src/main.ts");
  assert.match(main, /PluginBatchInstallModal/);
  assert.match(main, /openPluginBatchInstaller/);
  assert.match(main, /registerView\(V500_RESOURCE_HUB_VIEW/);
  assert.match(main, /new ResourceHubView/);
});

test("knowledge-base batch importer validates GitHub source, license, tree, limits and blob hashes", () => {
  const importer = read("../src/knowledge-base-batch-import.ts");
  assert.match(importer, /parseRepository/);
  assert.match(importer, /\/license/);
  assert.match(importer, /git\/trees/);
  assert.match(importer, /MAX_FILES/);
  assert.match(importer, /MAX_TOTAL_BYTES/);
  assert.match(importer, /gitBlobSha/);
  assert.match(importer, /预检并一次性导入所选知识库/);
  assert.match(importer, /if \(!window\.confirm\(/);
  assert.match(importer, /const plans: ImportPlan\[\] = \[\]/);
  assert.match(importer, /Git 对象 SHA-1 校验失败/);
  assert.match(importer, /V500\/Knowledge-Bases/);
  assert.match(importer, /adapter\.exists\(destination\)/);
  assert.match(importer, /为防止覆盖/);
  assert.match(importer, /adapter\.rmdir\(directory, false\)/);
});

test("knowledge-base batch importer cannot be opened through the resource hub entry point", () => {
  const hub = read("../src/resource-hub.ts");
  const main = read("../src/main.ts");
  assert.match(hub, /知识库一键导入暂不可用（安全限制）/);
  assert.match(hub, /acquire\.disabled = true/);
  assert.match(main, /知识库批量导入已关闭/);
  assert.doesNotMatch(main, /new KnowledgeBaseBatchImportModal/);
});


test("release inspector reports the configured 5 MiB total asset limit", () => {
  const inspector = read("../src/release-inspector.ts");
  assert.match(inspector, /const MAX_TOTAL_SIZE = 5 \* 1024 \* 1024/);
  assert.match(inspector, /Release assets exceed the 5 MiB total size limit/);
  assert.doesNotMatch(inspector, /Release assets exceed the 25 MiB total size limit/);
});
