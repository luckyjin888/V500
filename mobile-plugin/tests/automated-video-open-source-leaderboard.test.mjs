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
  assert.match(source, /const queries = \\[/);
  assert.match(source, /Stars 降序/);
  assert.match(source, /源码导入暂时关闭/);
  assert.match(source, /download\\.disabled = true/);
  assert.match(source, /Obsidian 当前公开下载接口会在返回前缓冲完整响应/);
});
