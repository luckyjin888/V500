import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("quantitative open-source Top 100 is a separate GitHub Stars ranking", () => {
  const source = read("../src/quantitative-open-source-leaderboard.ts");
  assert.match(source, /quantitative finance OR algorithmic trading OR trading bot OR backtesting/);
  assert.match(source, /sort=stars&order=desc&per_page=100/);
  assert.match(source, /slice\(0, 100\)/);
  assert.match(source, /Stars 降序/);
  assert.match(source, /不代表策略收益/);
});

test("quantitative repository downloads are ZIP-only, bounded, confirmed, and Vault-local", () => {
  const source = read("../src/quantitative-open-source-leaderboard.ts");
  assert.match(source, /window\.confirm/);
  assert.match(source, /V500\/Resources\/Quantitative-Open-Source/);
  assert.match(source, /MAX_ARCHIVE_BYTES = 50 \* 1024 \* 1024/);
  assert.match(source, /bytes\[0\] !== 0x50/);
  assert.match(source, /adapter\.writeBinary\(filePath, archiveBuffer\)/);
  assert.match(source, /不会执行或安装/);
  assert.match(source, /entry\.fullName/);
});
