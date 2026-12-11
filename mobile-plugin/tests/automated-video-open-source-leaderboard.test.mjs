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

test("video source acquisition uses bounded CORS-free per-file downloads and verifies Git objects", () => {
  const source = read("../src/automated-video-open-source-leaderboard.ts");
  assert.match(source, /window\.confirm/);
  assert.match(source, /V500\/Resources\/Automated-Video-Open-Source/);
  assert.match(source, /MAX_SOURCE_FILE_BYTES = 2 \* 1024 \* 1024/);
  assert.match(source, /MAX_SOURCE_FILES = 500/);
  assert.match(source, /MAX_SOURCE_TOTAL_BYTES = 50 \* 1024 \* 1024/);
  assert.ok(source.includes('url: base + "/git/blobs/" + file.sha'));
  assert.ok(source.includes("blob.size !== file.size"));
  assert.ok(source.includes('blob.encoding !== "base64"'));
  assert.ok(source.includes("maxBase64Length"));
  assert.ok(source.includes("atob(encoded)"));
  assert.match(source, /gitBlobSha\(bytes\)/);
  assert.ok(source.includes('url.pathname.replace(/\\/$/, "")'));
  assert.match(source, /const ownerDirectory = RESOURCE_ROOT \+ "\/" \+ owner/);
  assert.match(source, /path\.length <= 1024/);
  assert.ok(source.includes('file.path.toLowerCase() !== "v500-source-info.md"'));
  assert.ok(source.includes("activeDownloadDestinations.has(destination)"));
  assert.ok(source.includes("activeDownloadDestinations.add(destination)"));
  assert.ok(source.includes("activeDownloadDestinations.delete(destination)"));
  assert.ok(source.includes("V500 下载内容预览"));
  assert.ok(source.includes("预计下载总量"));
  assert.ok(source.includes("超过单文件 2 MB 限制"));
  assert.match(source, /bytes\.byteLength !== file\.size/);
  assert.match(source, /adapter\.writeBinary\(outputPath/);
  assert.match(source, /V500-SOURCE-INFO\.md/);
  assert.doesNotMatch(source, /fetch\(archiveUrl/);
  assert.doesNotMatch(source, /response\.body\?\.getReader/);
  assert.match(source, /不会执行代码、安装插件/);
  assert.match(source, /entry\.fullName/);
});
