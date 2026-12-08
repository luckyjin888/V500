import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

const bundled = await build({
  entryPoints: ["src/plugin-id-policy.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const encoded = Buffer.from(bundled.outputFiles[0].text).toString("base64");
const { isSafeCommunityPluginId } = await import(`data:text/javascript;base64,${encoded}`);

test("accepts valid upstream community IDs containing obsidian or ending in plugin", () => {
  assert.equal(isSafeCommunityPluginId("obsidian-git"), true);
  assert.equal(isSafeCommunityPluginId("obsidian-tasks-plugin"), true);
  assert.equal(isSafeCommunityPluginId("obsidian-languagetool-plugin"), true);
  assert.equal(isSafeCommunityPluginId("quickadd"), true);
});

test("rejects traversal, invalid IDs and V500's own runtime ID", () => {
  assert.equal(isSafeCommunityPluginId("../outside"), false);
  assert.equal(isSafeCommunityPluginId("UpperCase"), false);
  assert.equal(isSafeCommunityPluginId("cross-platform-manager"), false);
});
