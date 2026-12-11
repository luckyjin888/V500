import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("automated video open-source Top 100 uses bounded GitHub Stars searches", () => {
  const source = read("../src/automated-video-open-source-leaderboard.ts");
  assert.match(source, /const queries = \[/);
  assert.match(source, /Promise\.all\(queries\.map/);
  assert.match(source, /incomplete_results === true/);
  assert.match(source, /query\.match\(\/\\b\(\?:AND\|OR\|NOT\)\\b\/g\)/);
  assert.match(source, /sort=stars&order=desc&per_page=100/);
  assert.match(source, /slice\(0, 100\)/);
  assert.match(source, /Stars 降序/);
  assert.match(source, /AI 文生视频/);
  assert.match(source, /不代表生成效果/);
});

test("video source downloads stream with a hard cap before Vault write", () => {
  const source = read("../src/automated-video-open-source-leaderboard.ts");
  assert.match(source, /window\.confirm/);
  assert.match(source, /V500\/Resources\/Automated-Video-Open-Source/);
  assert.match(source, /MAX_ARCHIVE_BYTES = 50 \* 1024 \* 1024/);
  assert.match(source, /response\.body\?\.getReader\(\)/);
  assert.match(source, /downloadedBytes > MAX_ARCHIVE_BYTES/);
  assert.match(source, /await reader\.cancel\(\)/);
  assert.match(source, /bytes\[0\] !== 0x50/);
  assert.match(source, /adapter\.writeBinary\(filePath, archiveBuffer\.buffer/);
  assert.match(source, /不会执行或安装/);
  assert.match(source, /entry\.fullName/);
});
