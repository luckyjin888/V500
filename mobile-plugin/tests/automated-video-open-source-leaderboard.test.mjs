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

test("video source acquisition streams raw files with a receive-time byte cap and verifies immutable Git objects", () => {
  const source = read("../src/automated-video-open-source-leaderboard.ts");
  assert.match(source, /window\.confirm/);
  assert.match(source, /V500\/Resources\/Automated-Video-Open-Source/);
  assert.match(source, /MAX_SOURCE_FILE_BYTES = 2 \* 1024 \* 1024/);
  assert.match(source, /MAX_SOURCE_FILES = 500/);
  assert.match(source, /MAX_SOURCE_TOTAL_BYTES = 50 \* 1024 \* 1024/);
  assert.ok(source.includes('const rawUrl = "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + immutableCommitSha + "/"'));
  assert.ok(source.includes('url: base + "/commits/" + encodeURIComponent(repository.default_branch)'));
  assert.match(source, /async function readBoundedRawFile\(url: string, maxBytes: number\)/);
  assert.match(source, /const response = await fetch\(url/);
  assert.match(source, /response\.body\.getReader\(\)/);
  assert.match(source, /receivedBytes \+= chunk\.byteLength/);
  assert.match(source, /receivedBytes > maxBytes/);
  assert.match(source, /await reader\.cancel\(/);
  assert.match(source, /fail closed|停止下载/);
  assert.ok(source.includes("readBoundedRawFile(rawUrl, selectedPerFileLimit)"));
  assert.doesNotMatch(source, /requestUrl\(\{[\s\S]{0,400}raw\.arrayBuffer/);

  assert.ok(source.includes("MAX_CONFIRMED_SOURCE_FILE_BYTES = 20 * 1024 * 1024"));
  assert.ok(source.includes("V500 下载内容预览"));
  assert.ok(source.includes("预计下载总量"));
  assert.ok(source.includes("媒体/模型/压缩包等非源码资源"));
  assert.ok(source.includes('file.path.toLowerCase() !== reservedPath'));
  assert.ok(source.includes("大小写冲突的路径"));
  assert.ok(source.includes("activeDownloadDestinations.has(downloadLockKey)"));
  assert.ok(source.includes("activeDownloadDestinations.add(downloadLockKey)"));
  assert.ok(source.includes("activeDownloadDestinations.delete(downloadLockKey)"));
  assert.match(source, /gitBlobSha\(bytes\)/);
  assert.ok(source.includes('url.pathname.replace(/\\/$/, "")'));
  assert.match(source, /const ownerDirectory = RESOURCE_ROOT \+ "\/" \+ owner/);
  assert.match(source, /path\.length <= 1024/);
  assert.match(source, /bytes\.byteLength !== file\.size/);
  assert.match(source, /adapter\.writeBinary\(outputPath/);
  assert.match(source, /V500-SOURCE-INFO\.md/);
  assert.doesNotMatch(source, /fetch\(archiveUrl/);
  assert.match(source, /response\.body\.getReader/);
  assert.match(source, /不会执行代码、安装插件/);
  assert.match(source, /entry\.fullName/);
});
