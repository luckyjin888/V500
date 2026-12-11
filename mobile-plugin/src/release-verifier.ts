import { requestUrl } from "obsidian";
import type { ReleaseInspection } from "./release-inspector";

export interface VerifiedReleaseManifest {
  id: string;
  version: string;
  minAppVersion: string;
}

export interface VerifiedReleaseAssetBytes {
  name: "manifest.json" | "main.js" | "styles.css";
  bytes: Uint8Array;
  sha256: string;
}

export interface ReleaseAssetProgress {
  phase: "downloading" | "downloaded" | "verified" | "failed";
  assetName: string;
  completedAssets: number;
  totalAssets: number;
  downloadedBytes: number;
  totalBytes: number;
  detail?: string;
}

export interface AssetVerificationReport {
  verified: boolean;
  manifest: VerifiedReleaseManifest | null;
  /** Exact digest-verified bytes; empty unless the entire release passes verification. */
  verifiedAssets: VerifiedReleaseAssetBytes[];
  reasons: string[];
}

interface PluginManifest {
  id?: unknown;
  version?: unknown;
  minAppVersion?: unknown;
  isDesktopOnly?: unknown;
}

const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function parseVersion(value: string): [number, number, number] | null {
  const match = value.match(VERSION);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareVersions(left: string, right: string): number | null {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return null;
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] < b[index] ? -1 : 1;
  }
  return 0;
}

/**
 * Downloads only the allowlisted release assets into memory, verifies their
 * SHA-256 digests against GitHub's published asset digests, and validates the
 * manifest. It does not write to the vault or execute downloaded code.
 */
export async function verifyReleaseAssets(
  release: ReleaseInspection,
  expectedPluginId: string,
  obsidianVersion: string,
  onProgress?: (progress: ReleaseAssetProgress) => void,
): Promise<AssetVerificationReport> {
  const reasons: string[] = [];
  if (!release.ok || !release.tag || !release.installable) {
    return { verified: false, manifest: null, verifiedAssets: [], reasons: ["Release metadata has not passed its safety checks."] };
  }

  const maxAssetBytes: Record<string, number> = {
    "manifest.json": 256 * 1024,
    "main.js": 4 * 1024 * 1024,
    "styles.css": 1 * 1024 * 1024,
  };
  let declaredTotalBytes = 0;
  for (const asset of release.assets) {
    const limit = maxAssetBytes[asset.name];
    if (limit === undefined || !Number.isSafeInteger(asset.size) || asset.size < 0 || asset.size > limit) {
      return { verified: false, manifest: null, verifiedAssets: [], reasons: [`${asset.name}: asset exceeds the strict pre-download size policy or has invalid size metadata.`] };
    }
    declaredTotalBytes += asset.size;
  }
  if (declaredTotalBytes > 5 * 1024 * 1024) {
    return { verified: false, manifest: null, verifiedAssets: [], reasons: ["Release assets exceed the 5 MiB total pre-download limit."] };
  }

  const manifestAsset = release.assets.find((asset) => asset.name === "manifest.json");
  if (!manifestAsset) {
    return { verified: false, manifest: null, verifiedAssets: [], reasons: ["manifest.json is missing."] };
  }

  let manifest: PluginManifest | null = null;
  const verifiedAssets: VerifiedReleaseAssetBytes[] = [];
  const eligibleAssets = release.assets.filter((asset) => asset.digestVerified && asset.digest && /^sha256:[a-f0-9]{64}$/i.test(asset.digest));
  const totalBytes = eligibleAssets.reduce((sum, asset) => sum + (Number.isSafeInteger(asset.size) && asset.size > 0 ? asset.size : 0), 0);
  let downloadedBytes = 0;
  let completedAssets = 0;
  for (const asset of release.assets) {
    if (!asset.digestVerified || !asset.digest || !/^sha256:[a-f0-9]{64}$/i.test(asset.digest)) {
      reasons.push(`${asset.name}: no valid SHA-256 digest metadata.`);
      continue;
    }
    onProgress?.({ phase: "downloading", assetName: asset.name, completedAssets, totalAssets: eligibleAssets.length, downloadedBytes, totalBytes });
    const response = await requestUrl({
      url: asset.downloadUrl,
      headers: { Accept: "application/octet-stream" },
      throw: false,
    });
    if (response.status < 200 || response.status >= 300) {
      reasons.push(`${asset.name}: download failed with HTTP ${response.status}.`);
      onProgress?.({ phase: "failed", assetName: asset.name, completedAssets, totalAssets: eligibleAssets.length, downloadedBytes, totalBytes, detail: `HTTP ${response.status}` });
      continue;
    }
    const bytes = response.arrayBuffer;
    downloadedBytes += bytes.byteLength;
    completedAssets += 1;
    onProgress?.({ phase: "downloaded", assetName: asset.name, completedAssets, totalAssets: eligibleAssets.length, downloadedBytes, totalBytes });
    if (bytes.byteLength !== asset.size) {
      reasons.push(`${asset.name}: downloaded size does not match GitHub metadata.`);
      continue;
    }
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const actual = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    if (actual.toLowerCase() !== asset.digest.slice("sha256:".length).toLowerCase()) {
      reasons.push(`${asset.name}: SHA-256 digest mismatch.`);
      onProgress?.({ phase: "failed", assetName: asset.name, completedAssets, totalAssets: eligibleAssets.length, downloadedBytes, totalBytes, detail: "SHA-256 digest mismatch" });
      continue;
    }
    onProgress?.({ phase: "verified", assetName: asset.name, completedAssets, totalAssets: eligibleAssets.length, downloadedBytes, totalBytes });
    verifiedAssets.push({
      name: asset.name as VerifiedReleaseAssetBytes["name"],
      bytes: new Uint8Array(bytes),
      sha256: actual,
    });
    if (asset.name === "manifest.json") {
      try {
        const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          throw new Error("Manifest must be a JSON object.");
        }
        manifest = parsed as PluginManifest;
      } catch (error) {
        reasons.push(error instanceof Error ? error.message : "manifest.json is invalid JSON.");
      }
    }
  }

  if (!manifest) {
    reasons.push("A digest-verified manifest could not be read.");
    return { verified: false, manifest: null, verifiedAssets: [], reasons };
  }
  if (manifest.id !== expectedPluginId) reasons.push("Manifest plugin ID does not match the catalogue entry.");
  if (typeof manifest.version !== "string" || manifest.version.replace(/^v/, "") !== release.version) {
    reasons.push("Manifest version does not match the selected GitHub release tag.");
  }
  if (typeof manifest.minAppVersion !== "string" || !parseVersion(manifest.minAppVersion)) {
    reasons.push("Manifest minAppVersion is missing or invalid.");
  } else {
    const comparison = compareVersions(obsidianVersion, manifest.minAppVersion);
    if (comparison === null) reasons.push("Obsidian or minAppVersion is not a supported semantic version.");
    else if (comparison < 0) reasons.push(`Requires Obsidian ${manifest.minAppVersion} or newer.`);
  }
  if (manifest.isDesktopOnly !== false) {
    reasons.push("Manifest does not explicitly declare isDesktopOnly: false.");
  }

  return {
    verified: reasons.length === 0,
    verifiedAssets: reasons.length === 0 ? verifiedAssets : [],
    manifest: reasons.length === 0 ? {
      id: manifest.id as string,
      version: manifest.version as string,
      minAppVersion: manifest.minAppVersion as string,
    } : null,
    reasons,
  };
}


/** Backward-compatible name retained for callers that inspect only latest releases. */
export const verifyLatestReleaseAssets = verifyReleaseAssets;
