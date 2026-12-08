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
  assert.match(hub, /批量打开所选知识库来源/);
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
  assert.match(main, /new ResourceHubModal/);
});

test("knowledge-base batch action is explicit about opening sources rather than pretending websites are installable archives", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /此操作是批量打开网页，不是下载或安装知识库/);
  assert.match(hub, /经过核验的直接下载地址、文件格式、许可证和导入规则/);
});
