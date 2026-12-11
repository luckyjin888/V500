import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("automated video open-source Top 100 uses bounded GitHub Stars searches", () => {
  const source = read("../src/automated-video-open-source-leaderboard.ts");
  assert.match(source, /const queries = \[/);
  assert.match(source, /Promise\.all\(queries\.map/);
  assert.match(source, /incomplete_results === true/);
  assert.match(source, /MIN_SEARCH_INTERVAL_MS = 60 \* 1000/);
  assert.match(source, /inFlightSearch/);
  assert.match(source, /刷新过于频繁/);
  assert.match(source, /query\.match\(\/\\b\(\?:AND\|OR\|NOT\)\\b\/g\)/);
  assert.match(source, /sort=stars&order=desc&per_page=100/);
  assert.match(source, /slice\(0, 100\)/);
  assert.match(source, /Stars 降序/);
  assert.match(source, /AI 文生视频/);
  assert.match(source, /不代表生成效果/);
});

test("video source import is disabled while ranking discovery remains available", () => {
  const source = read("../src/automated-video-open-source-leaderboard.ts");
  assert.match(source, /const queries = \[/);
  assert.match(source, /Stars 降序/);
  assert.match(source, /源码导入暂时关闭/);
  assert.match(source, /download\.disabled = true/);
  assert.match(source, /Obsidian 当前公开下载接口会在返回前缓冲完整响应/);
  assert.doesNotMatch(source, /downloadRepository/);
  assert.doesNotMatch(source, /writeBinary|adapter\\.write/);
  assert.doesNotMatch(source, /RESOURCE_ROOT|MAX_SOURCE_FILE/);
});


test("knowledge-base batch import is disabled while source discovery links remain available", () => {
  const hub = read("../src/resource-hub.ts");
  assert.match(hub, /知识库一键导入暂不可用（安全限制）/);
  assert.match(hub, /acquire\.disabled = true/);
  assert.match(hub, /批量打开来源网页/);
  assert.doesNotMatch(hub, /acquire\.addEventListener\("click", \(\) => this\.openKnowledgeBaseBatchImporter/);
  const main = read("../src/main.ts");
  assert.match(main, /知识库批量导入已关闭/);
  assert.doesNotMatch(main, /new KnowledgeBaseBatchImportModal/);
});
