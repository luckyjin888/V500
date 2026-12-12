import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

const bundled = await build({
  entryPoints: ["src/version-policy.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const encoded = Buffer.from(bundled.outputFiles[0].text).toString("base64");
const {
  compareStableVersions,
  getVersionChangeKind,
  canInstallLockedVersion,
} = await import(`data:text/javascript;base64,${encoded}`);

test("compares stable semantic versions without lexicographic mistakes", () => {
  assert.equal(compareStableVersions("1.10.0", "1.9.9"), 1);
  assert.equal(compareStableVersions("2.0.0", "2.0.0"), 0);
  assert.equal(compareStableVersions("1.2.9", "1.3.0"), -1);
  assert.equal(compareStableVersions("v1.2.3", "1.2.3"), null);
  assert.equal(compareStableVersions("latest", "1.2.3"), null);
});

test("classifies install, update, downgrade and same-version selection", () => {
  assert.equal(getVersionChangeKind(null, "1.0.0"), "install");
  assert.equal(getVersionChangeKind("1.0.0", "1.1.0"), "update");
  assert.equal(getVersionChangeKind("2.0.0", "1.9.0"), "downgrade");
  assert.equal(getVersionChangeKind("1.2.3", "1.2.3"), "same");
  assert.equal(getVersionChangeKind("unknown", "1.2.3"), "unknown");
});

test("version lock permits only the locked version until explicitly changed", () => {
  const lock = { version: "1.2.3", lockedAt: "2026-12-08T00:00:00.000Z" };
  assert.deepEqual(canInstallLockedVersion("1.2.3", lock), { allowed: true, reason: null });
  const blocked = canInstallLockedVersion("1.2.4", lock);
  assert.equal(blocked.allowed, false);
  assert.match(blocked.reason, /locked/);
  assert.deepEqual(canInstallLockedVersion("1.2.4", null), { allowed: true, reason: null });
});
