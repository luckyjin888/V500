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
        contents: `export async function requestUrl({ url }) { const value = globalThis.__releaseResponses?.[url]; if (!value) throw new Error("Unexpected URL: " + url); return typeof value === "function" ? value() : value; }`,
        loader: "js",
      }));
    },
  }],
});
const encoded = Buffer.from(bundled.outputFiles[0].text).toString("base64");
const { inspectReleaseHistory, clearReleaseInspectionCache } = await import(`data:text/javascript;base64,${encoded}`);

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
  clearReleaseInspectionCache();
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
  clearReleaseInspectionCache();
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
  clearReleaseInspectionCache();
  await assert.rejects(() => inspectReleaseHistory("https://github.com/acme/demo/issues"), /canonical HTTPS/);
  await assert.rejects(() => inspectReleaseHistory("http://github.com/acme/demo"), /canonical HTTPS/);
});


test("release history caches successful metadata and avoids duplicate API calls", async () => {
  clearReleaseInspectionCache();
  const endpoint = "https://api.github.com/repos/acme/cache-demo/releases?per_page=100";
  let calls = 0;
  globalThis.__releaseResponses = {
    [endpoint]: { status: 200, json: [release("v1.2.3")] },
  };
  const original = globalThis.__releaseResponses[endpoint];
  globalThis.__releaseResponses[endpoint] = () => { calls += 1; return original; };
  await inspectReleaseHistory("https://github.com/acme/cache-demo");
  await inspectReleaseHistory("https://github.com/acme/cache-demo");
  assert.equal(calls, 1);
});

test("GitHub primary rate-limit 403 explains quota reset instead of a generic access error", async () => {
  clearReleaseInspectionCache();
  const endpoint = "https://api.github.com/repos/acme/limited/releases?per_page=100";
  globalThis.__releaseResponses = {
    [endpoint]: {
      status: 403,
      headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1893456000" },
      json: { message: "API rate limit exceeded" },
    },
  };
  await assert.rejects(
    () => inspectReleaseHistory("https://github.com/acme/limited"),
    /unauthenticated API quota is exhausted.*quota resets/i,
  );
  await assert.rejects(
    () => inspectReleaseHistory("https://github.com/acme/another-repo"),
    /temporarily paused after rate limiting/i,
  );
});

test("GitHub secondary throttling 403 is reported separately", async () => {
  clearReleaseInspectionCache();
  const endpoint = "https://api.github.com/repos/acme/secondary/releases?per_page=100";
  globalThis.__releaseResponses = {
    [endpoint]: {
      status: 403,
      headers: { "retry-after": "30" },
      json: { message: "You have exceeded a secondary rate limit." },
    },
  };
  await assert.rejects(
    () => inspectReleaseHistory("https://github.com/acme/secondary"),
    /temporarily throttled.*30 seconds/i,
  );
});
