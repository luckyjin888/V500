import { requestUrl } from "obsidian";

export interface ReleaseAssetInspection {
  name: string;
  size: number;
  digest: string | null;
  digestVerified: boolean;
  downloadUrl: string;
}

export interface ReleaseInspection {
  ok: boolean;
  installable: boolean;
  repository: string;
  tag: string | null;
  version: string | null;
  htmlUrl: string | null;
  name?: string | null;
  notes?: string | null;
  publishedAt?: string | null;
  assets: ReleaseAssetInspection[];
  reasons: string[];
}

interface GitHubReleaseAsset {
  name?: unknown;
  size?: unknown;
  digest?: unknown;
  browser_download_url?: unknown;
}

interface GitHubRelease {
  tag_name?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  html_url?: unknown;
  name?: unknown;
  body?: unknown;
  published_at?: unknown;
  assets?: unknown;
}

// Conservative metadata preflight limits. These reject oversized releases
// before any binary asset request; they do not claim a streaming memory cap.
const MAX_SIZES: Record<string, number> = {
  "manifest.json": 256 * 1024,
  "main.js": 4 * 1024 * 1024,
  "styles.css": 1 * 1024 * 1024,
};
const MAX_TOTAL_SIZE = 5 * 1024 * 1024;
const SEMVER = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRepository(repositoryUrl: string): { owner: string; repo: string } {
  const url = new URL(repositoryUrl);
  const match = url.pathname.match(/^\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/?$/);
  if (
    url.protocol !== "https:" || url.hostname !== "github.com"
    || url.username || url.password || url.search || url.hash || !match
  ) {
    throw new Error("Only a canonical HTTPS github.com/owner/repository URL is accepted.");
  }
  return { owner: match[1], repo: match[2] };
}

function inspectAsset(raw: unknown, owner: string, repo: string): ReleaseAssetInspection {
  if (!isRecord(raw)) throw new Error("Release contains an invalid asset record.");
  const asset = raw as GitHubReleaseAsset;
  if (
    typeof asset.name !== "string" || typeof asset.size !== "number"
    || !Number.isSafeInteger(asset.size) || asset.size < 0
    || typeof asset.browser_download_url !== "string"
  ) throw new Error("Release asset is missing a valid name, size, or download URL.");
  const limit = MAX_SIZES[asset.name];
  if (limit === undefined) throw new Error(`Unexpected release asset: ${asset.name}`);
  if (asset.size > limit) throw new Error(`${asset.name} exceeds its configured size limit.`);
  const download = new URL(asset.browser_download_url);
  const expectedPrefix = `/${owner}/${repo}/releases/download/`;
  if (
    download.protocol !== "https:" || download.hostname !== "github.com"
    || download.username || download.password || download.search || download.hash
    || !download.pathname.startsWith(expectedPrefix)
    || download.pathname.split("/").length < 7
  ) throw new Error(`Asset ${asset.name} has an untrusted download URL.`);
  const digest = typeof asset.digest === "string" ? asset.digest : null;
  return {
    name: asset.name,
    size: asset.size,
    digest,
    digestVerified: digest !== null && /^sha256:[a-f0-9]{64}$/i.test(digest),
    downloadUrl: download.toString(),
  };
}

function inspectReleasePayload(raw: unknown, owner: string, repo: string): ReleaseInspection {
  const repository = `${owner}/${repo}`;
  if (!isRecord(raw)) throw new Error("GitHub returned an invalid release response.");
  const release = raw as GitHubRelease;
  if (release.draft !== false || release.prerelease !== false) {
    throw new Error("Only published, non-draft, non-prerelease releases are accepted.");
  }
  if (typeof release.tag_name !== "string" || !SEMVER.test(release.tag_name)) {
    throw new Error("Release tag is not a supported semantic version.");
  }
  if (!Array.isArray(release.assets)) throw new Error("GitHub release asset list is invalid.");
  const assets = release.assets.map((asset) => inspectAsset(asset, owner, repo));
  const names = assets.map((asset) => asset.name);
  if (new Set(names).size !== names.length) throw new Error("Release contains duplicate asset names.");
  if (!names.includes("manifest.json") || !names.includes("main.js")) {
    throw new Error("Release must include both manifest.json and main.js.");
  }
  if (assets.reduce((sum, asset) => sum + asset.size, 0) > MAX_TOTAL_SIZE) {
    throw new Error("Release assets exceed the 25 MiB total size limit.");
  }
  const reasons = assets
    .filter((asset) => !asset.digestVerified)
    .map((asset) => `${asset.name} has no valid GitHub SHA-256 digest; cryptographic integrity cannot be verified.`);
  return {
    ok: true,
    installable: reasons.length === 0,
    repository,
    tag: release.tag_name,
    version: release.tag_name.replace(/^v/, ""),
    htmlUrl: typeof release.html_url === "string" ? release.html_url : null,
    name: typeof release.name === "string" ? release.name : null,
    notes: typeof release.body === "string" ? release.body : null,
    publishedAt: typeof release.published_at === "string" ? release.published_at : null,
    assets,
    reasons,
  };
}

const RELEASE_CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_SPACING_MS = 350;
const responseCache = new Map<string, { expiresAt: number; payload: unknown }>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let requestQueue: Promise<void> = Promise.resolve();
let lastRequestAt = 0;
let apiBlockedUntil = 0;

function headerValue(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const record = headers as Record<string, unknown>;
  const direct = record[name] ?? record[name.toLowerCase()] ?? record[name.toUpperCase()];
  if (typeof direct === "string") return direct;
  const matching = Object.entries(record).find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1];
  return typeof matching === "string" ? matching : null;
}

function responseMessage(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  return typeof payload.message === "string" ? payload.message : null;
}

function rateLimitError(status: number, headers: unknown, payload: unknown): Error {
  const remaining = headerValue(headers, "x-ratelimit-remaining");
  const reset = headerValue(headers, "x-ratelimit-reset");
  const retryAfter = headerValue(headers, "retry-after");
  const message = responseMessage(payload);
  let waitHint = "";
  if (retryAfter && /^\d+$/.test(retryAfter)) {
    apiBlockedUntil = Math.max(apiBlockedUntil, Date.now() + Number(retryAfter) * 1000);
  } else if (reset && /^\d+$/.test(reset) && remaining === "0") {
    apiBlockedUntil = Math.max(apiBlockedUntil, Number(reset) * 1000);
  } else if (status === 429 || /secondary rate limit|abuse detection/i.test(message || "")) {
    apiBlockedUntil = Math.max(apiBlockedUntil, Date.now() + 60 * 1000);
  }
  if (retryAfter && /^\d+$/.test(retryAfter)) {
    waitHint = ` Retry after approximately ${retryAfter} seconds.`;
  } else if (reset && /^\d+$/.test(reset)) {
    const resetDate = new Date(Number(reset) * 1000);
    if (!Number.isNaN(resetDate.getTime())) waitHint = ` GitHub says the quota resets at ${resetDate.toLocaleString()}.`;
  }
  if (status === 429 || retryAfter || /secondary rate limit|abuse detection/i.test(message || "")) {
    return new Error(`GitHub temporarily throttled this request (HTTP ${status}). Stop retrying and wait before trying again.${waitHint}${message ? ` Details: ${message}` : ""}`);
  }
  if (remaining === "0") {
    return new Error(`GitHub's unauthenticated API quota is exhausted (HTTP 403). V500 will not bypass GitHub's limit. Wait for the quota reset, then retry.${waitHint}${message ? ` Details: ${message}` : ""}`);
  }
  return new Error(`GitHub refused the API request (HTTP ${status}); this may be a repository access restriction, an API policy restriction, or a rate limit. Check the repository visibility and network/proxy route before retrying.${waitHint}${message ? ` Details: ${message}` : ""}`);
}

async function serializedRequest(url: string): Promise<unknown> {
  const run = requestQueue.then(async () => {
    if (apiBlockedUntil > Date.now()) {
      const resumeAt = new Date(apiBlockedUntil).toLocaleString();
      throw new Error(`GitHub API requests are temporarily paused after rate limiting. Try again after ${resumeAt}.`);
    }
    const delay = Math.max(0, REQUEST_SPACING_MS - (Date.now() - lastRequestAt));
    if (delay > 0) await new Promise<void>((resolve) => setTimeout(resolve, delay));
    const response = await requestUrl({
      url,
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      throw: false,
    });
    lastRequestAt = Date.now();
    if (response.status === 403 || response.status === 429) {
      return Promise.reject(rateLimitError(response.status, response.headers, response.json));
    }
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`GitHub Release lookup failed (HTTP ${response.status}).`);
    }
    return response.json;
  });
  requestQueue = run.then(() => undefined, () => undefined);
  return run;
}

async function fetchJson(url: string): Promise<unknown> {
  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.payload;
  if (cached) responseCache.delete(url);

  const existing = inFlightRequests.get(url);
  if (existing) return existing;

  const request = serializedRequest(url).then((payload) => {
    responseCache.set(url, { expiresAt: Date.now() + RELEASE_CACHE_TTL_MS, payload });
    return payload;
  }).finally(() => {
    inFlightRequests.delete(url);
  });
  inFlightRequests.set(url, request);
  return request;
}

/** Clear the in-memory release metadata cache; exported for deterministic tests. */
export function clearReleaseInspectionCache(): void {
  responseCache.clear();
  apiBlockedUntil = 0;
}


/** Inspects the latest stable release metadata only; no Vault writes occur. */
export async function inspectLatestRelease(repositoryUrl: string): Promise<ReleaseInspection> {
  const { owner, repo } = parseRepository(repositoryUrl);
  const payload = await fetchJson(`https://api.github.com/repos/${owner}/${repo}/releases/latest`);
  return inspectReleasePayload(payload, owner, repo);
}

/**
 * Returns up to 100 published stable releases from GitHub, newest first.
 * Drafts and prereleases are excluded from installation choices. Every
 * selected release still requires asset digest and manifest verification.
 */
export async function inspectReleaseHistory(repositoryUrl: string): Promise<ReleaseInspection[]> {
  const { owner, repo } = parseRepository(repositoryUrl);
  const payload = await fetchJson(`https://api.github.com/repos/${owner}/${repo}/releases?per_page=100`);
  if (!Array.isArray(payload)) throw new Error("GitHub returned an invalid release history.");
  const releases: ReleaseInspection[] = [];
  for (const raw of payload) {
    if (!isRecord(raw) || raw.draft !== false || raw.prerelease !== false) continue;
    try {
      releases.push(inspectReleasePayload(raw, owner, repo));
    } catch (error) {
      const release = raw as GitHubRelease;
      releases.push({
        ok: false,
        installable: false,
        repository: `${owner}/${repo}`,
        tag: typeof release.tag_name === "string" ? release.tag_name : null,
        version: typeof release.tag_name === "string" ? release.tag_name.replace(/^v/, "") : null,
        htmlUrl: typeof release.html_url === "string" ? release.html_url : null,
        name: typeof release.name === "string" ? release.name : null,
        notes: typeof release.body === "string" ? release.body : null,
        publishedAt: typeof release.published_at === "string" ? release.published_at : null,
        assets: [],
        reasons: [error instanceof Error ? error.message : "Release metadata is invalid."],
      });
    }
  }
  return releases;
}
