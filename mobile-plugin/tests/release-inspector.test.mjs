import assert from "node:assert/strict";
import { test } from "node:test";
import { build } from "esbuild";

const bundled = await build({
  entryPoints: ["src/release-inspector.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  plugins: [{
    name: "obsidian-request-url-test-double",
    setup(build) {
      build.onResolve({ filter: /^obsidian$/ }, () => ({ path: "obsidian-test-double", namespace: "test" }));
      build.onLoad({ filter: /.*/, namespace: "test" }, () => ({
        contents: `export async function requestUrl({ url }) { const value = globalThis.__releaseResponses?.[url]; if (!value) throw new Error("Unexpected URL: " + url); return value; }`,
        loader: "js",
      }));
    },
  }],
});
const encoded = Buffer.from(bundled.outputFiles[0].text).toString("base64");
const { inspectReleaseHistory } = await import(`data:text/javascript;base64,${encoded}`);

function release(tag, overrides = {}) {
  return {
    tag_name: tag,
    draft: false,
    prerelease: false,
    html_url: `https://github.com/acme/demo/releases/tag/${tag}`,
    name: `Release ${tag}`,
    body: "Release notes",
    published_at: "2026-12-01T00:00:00Z",
    assets: [
      { name: "manifest.json", size: 20, digest: "sha256:" + "a".repeat(64), browser_download_url: `https://github.com/acme/demo/releases/download/${tag}/manifest.json` },
      { name: "main.js", size: 100, digest: "sha256:" + "b".repeat(64), browser_download_url: `https://github.com/acme/demo/releases/download/${tag}/main.js` },
    ],
    ...overrides,
  };
}

test("release history returns stable published versions newest-first and excludes drafts/prereleases", async () => {
  const endpoint = "https://api.github.com/repos/acme/demo/releases?per_page=100";
  globalThis.__releaseResponses = {
    [endpoint]: { status: 200, json: [
      release("v2.0.0"),
      release("v1.9.0"),
      release("v3.0.0-beta.1", { prerelease: true }),
      release("v0.9.0-draft", { draft: true }),
    ] },
  };
  const history = await inspectReleaseHistory("https://github.com/acme/demo");
  assert.deepEqual(history.map((item) => item.version), ["2.0.0", "1.9.0"]);
  assert.equal(history[0].installable, true);
  assert.equal(history[0].notes, "Release notes");
  assert.equal(history[0].publishedAt, "2026-12-01T00:00:00Z");
});

test("release history keeps malformed stable releases visible but non-installable", async () => {
  const endpoint = "https://api.github.com/repos/acme/demo/releases?per_page=100";
  globalThis.__releaseResponses = {
    [endpoint]: { status: 200, json: [
      release("1.0.0", { assets: [{ name: "README.md", size: 1, digest: null, browser_download_url: "https://github.com/acme/demo/releases/download/1.0.0/README.md" }] }),
    ] },
  };
  const history = await inspectReleaseHistory("https://github.com/acme/demo");
  assert.equal(history.length, 1);
  assert.equal(history[0].ok, false);
  assert.equal(history[0].installable, false);
  assert.match(history[0].reasons.join(" "), /Unexpected release asset/);
});

test("release history rejects non-canonical upstream URLs", async () => {
  await assert.rejects(() => inspectReleaseHistory("https://github.com/acme/demo/issues"), /canonical HTTPS/);
  await assert.rejects(() => inspectReleaseHistory("http://github.com/acme/demo"), /canonical HTTPS/);
});
