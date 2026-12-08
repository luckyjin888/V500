import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { test } from "node:test";
import { build } from "esbuild";

if (!globalThis.crypto) globalThis.crypto = webcrypto;
const bundled = await build({
  entryPoints: ["src/install-rollback.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const encoded = Buffer.from(bundled.outputFiles[0].text).toString("base64");
const { prepareBackupRestore } = await import(`data:text/javascript;base64,${encoded}`);

function bytes(text) { return new TextEncoder().encode(text); }
function record(name, value) {
  const data = bytes(value);
  return { name, byteLength: data.byteLength, sha256: createHash("sha256").update(data).digest("hex") };
}
function fixture() {
  const manifest = JSON.stringify({ id: "sample-tool", version: "1.2.3", minAppVersion: "1.5.0", isDesktopOnly: false });
  const main = "/* old plugin bundle */";
  const files = { "manifest.json": bytes(manifest), "main.js": bytes(main) };
  const backup = {
    schema_version: 1,
    plugin_id: "sample-tool",
    release_version: "1.3.0",
    target_directory: ".obsidian/plugins/sample-tool",
    transaction_id: "tx-previous",
    created_at: "2026-12-01T00:00:00.000Z",
    files: [record("manifest.json", manifest), record("main.js", main)],
  };
  return { manifestText: JSON.stringify(backup), files };
}

test("prepares a rollback plan only from an intact V500 backup", async () => {
  const input = fixture();
  const result = await prepareBackupRestore({
    pluginId: "sample-tool",
    configDir: ".obsidian",
    runtimePlatform: "macos", platformEvidence: { macos: "verified" }, obsidianApiVersion: "1.13.2",
    backupDirectory: "PluginManager/install-backups/sample-tool/tx-previous",
    ...input,
  });
  assert.equal(result.status, "ready");
  assert.equal(result.previousVersion, "1.2.3");
  assert.equal(result.plan.releaseVersion, "1.2.3");
  assert.equal(result.plan.targetDirectory, ".obsidian/plugins/sample-tool");
});

test("blocks a backup whose bytes no longer match its recorded digest", async () => {
  const input = fixture();
  input.files["main.js"] = bytes("/* bad plugin bundle */");
  const result = await prepareBackupRestore({
    pluginId: "sample-tool", configDir: ".obsidian", runtimePlatform: "macos", platformEvidence: { macos: "verified" }, obsidianApiVersion: "1.13.2",
    backupDirectory: "PluginManager/install-backups/sample-tool/tx-previous", ...input,
  });
  assert.equal(result.status, "blocked");
  assert.match(result.reasons.join(" "), /SHA-256/);
});

test("blocks backups for another plugin or an unsafe target path", async () => {
  const input = fixture();
  const wrongPlugin = await prepareBackupRestore({
    pluginId: "other-tool", configDir: ".obsidian", runtimePlatform: "macos", platformEvidence: { macos: "verified" }, obsidianApiVersion: "1.13.2",
    backupDirectory: "PluginManager/install-backups/sample-tool/tx-previous", ...input,
  });
  assert.equal(wrongPlugin.status, "blocked");
  const unsafe = await prepareBackupRestore({
    pluginId: "sample-tool", configDir: "../outside", runtimePlatform: "macos", platformEvidence: { macos: "verified" }, obsidianApiVersion: "1.13.2",
    backupDirectory: "PluginManager/install-backups/sample-tool/tx-previous", ...input,
  });
  assert.equal(unsafe.status, "blocked");
});

test("blocks rollback without verified platform evidence or sufficient Obsidian API version", async () => {
  const input = fixture();
  const unverified = await prepareBackupRestore({
    pluginId: "sample-tool", configDir: ".obsidian", runtimePlatform: "macos",
    platformEvidence: { macos: "declared_unverified" }, obsidianApiVersion: "1.13.2",
    backupDirectory: "PluginManager/install-backups/sample-tool/tx-previous", ...input,
  });
  assert.equal(unverified.status, "blocked");
  assert.match(unverified.reasons.join(" "), /compatibility evidence/);
  const tooOld = await prepareBackupRestore({
    pluginId: "sample-tool", configDir: ".obsidian", runtimePlatform: "macos",
    platformEvidence: { macos: "verified" }, obsidianApiVersion: "1.4.0",
    backupDirectory: "PluginManager/install-backups/sample-tool/tx-previous", ...input,
  });
  assert.equal(tooOld.status, "blocked");
  assert.match(tooOld.reasons.join(" "), /requires Obsidian/);
});
