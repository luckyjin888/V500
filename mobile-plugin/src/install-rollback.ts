import type { InstallPlan, InstallPlatform, InstallPlatformEvidence } from "./install-transaction";

const ALLOWED = new Set(["manifest.json", "main.js", "styles.css"]);
const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_TX = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const MAX_SIZES: Record<string, number> = {
  "manifest.json": 256 * 1024,
  "main.js": 20 * 1024 * 1024,
  "styles.css": 2 * 1024 * 1024,
};

export interface BackupManifest {
  schema_version: number;
  plugin_id: string;
  release_version: string;
  target_directory: string;
  transaction_id: string;
  created_at: string;
  files: Array<{ name: string; byteLength: number; sha256: string }>;
}

export interface BackupRestoreInput {
  pluginId: string;
  configDir: string;
  runtimePlatform: InstallPlatform;
  platformEvidence: InstallPlatformEvidence;
  obsidianApiVersion: string;
  backupDirectory: string;
  manifestText: string;
  files: Record<string, Uint8Array>;
}

export type BackupRestoreResult =
  | { status: "ready"; plan: InstallPlan; previousVersion: string }
  | { status: "blocked"; reasons: string[] };

async function sha256(bytes: Uint8Array): Promise<string> {
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const digest = await globalThis.crypto.subtle.digest("SHA-256", copy);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Converts a verified V500 allowlisted backup into a normal install plan.
 * It never reads arbitrary plugin settings or writes to the Vault.
 */
export async function prepareBackupRestore(input: BackupRestoreInput): Promise<BackupRestoreResult> {
  const reasons: string[] = [];
  if (!SAFE_ID.test(input.pluginId) || input.pluginId.includes("obsidian") || input.pluginId.endsWith("plugin")) {
    reasons.push("Plugin ID is not eligible for the guarded restore flow.");
  }
  if (!input.configDir || input.configDir.startsWith("/") || input.configDir.includes("\\")
      || input.configDir.split("/").some((part) => !part || part === "." || part === "..")) {
    reasons.push("Obsidian configDir is not a safe Vault-relative path.");
  }
  let backup: BackupManifest | null = null;
  try {
    const parsed: unknown = JSON.parse(input.manifestText);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("Backup manifest must be an object.");
    backup = parsed as BackupManifest;
  } catch (error) {
    reasons.push(error instanceof Error ? error.message : "Backup manifest is invalid JSON.");
  }
  if (!backup) return { status: "blocked", reasons };
  const requiredPlatforms: InstallPlatform[] = input.runtimePlatform === "ios"
    ? ["ios", "ipados"]
    : [input.runtimePlatform];
  for (const platform of requiredPlatforms) {
    if (input.platformEvidence[platform] !== "verified") {
      reasons.push(`Cannot restore on ${platform}: compatibility evidence is not verified.`);
    }
  }
  const expectedTarget = `${input.configDir}/plugins/${input.pluginId}`;
  const expectedBackupDirectory = `PluginManager/install-backups/${input.pluginId}/${backup.transaction_id}`;
  if (backup.schema_version !== 1 || backup.plugin_id !== input.pluginId
      || backup.target_directory !== expectedTarget || input.backupDirectory !== expectedBackupDirectory || !SAFE_TX.test(backup.transaction_id)
      || !Array.isArray(backup.files) || !Number.isFinite(Date.parse(backup.created_at))) {
    reasons.push("Backup manifest identity, target path, schema or timestamp is invalid.");
  }
  const records = Array.isArray(backup.files) ? backup.files : [];
  const names = records.map((file) => file?.name);
  if (new Set(names).size !== names.length || names.some((name) => typeof name !== "string" || !ALLOWED.has(name))) {
    reasons.push("Backup contains duplicate or non-allowlisted files.");
  }
  if (!names.includes("manifest.json") || !names.includes("main.js")) {
    reasons.push("Backup does not contain the required manifest.json and main.js files; it cannot be used as a version rollback.");
  }
  const assets: InstallPlan["assets"] = [];
  let totalBytes = 0;
  for (const record of records) {
    if (!record || !ALLOWED.has(record.name)) continue;
    const bytes = input.files[record.name];
    if (!(bytes instanceof Uint8Array) || bytes.byteLength !== record.byteLength
        || !/^[a-f0-9]{64}$/i.test(record.sha256 || "")) {
      reasons.push(`Backup file is missing or has invalid metadata: ${record.name}.`);
      continue;
    }
    if (bytes.byteLength > MAX_SIZES[record.name]) {
      reasons.push(`Backup file exceeds the configured size limit: ${record.name}.`);
      continue;
    }
    const actual = await sha256(bytes);
    if (actual.toLowerCase() !== record.sha256.toLowerCase()) {
      reasons.push(`Backup SHA-256 verification failed: ${record.name}.`);
      continue;
    }
    totalBytes += bytes.byteLength;
    assets.push({ name: record.name as InstallPlan["assets"][number]["name"], bytes: new Uint8Array(bytes), sha256: actual });
  }
  if (totalBytes > 25 * 1024 * 1024) reasons.push("Backup exceeds the 25 MiB restore size limit.");
  const manifestAsset = assets.find((asset) => asset.name === "manifest.json");
  let pluginManifest: { id?: unknown; version?: unknown; minAppVersion?: unknown; isDesktopOnly?: unknown } | null = null;
  if (manifestAsset) {
    try {
      const parsed: unknown = JSON.parse(new TextDecoder().decode(manifestAsset.bytes));
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error("Backed-up plugin manifest is invalid.");
      pluginManifest = parsed as { id?: unknown; version?: unknown; minAppVersion?: unknown; isDesktopOnly?: unknown };
    } catch (error) {
      reasons.push(error instanceof Error ? error.message : "Backed-up plugin manifest is invalid.");
    }
  }
  if (!pluginManifest || pluginManifest.id !== input.pluginId
      || typeof pluginManifest.version !== "string" || !VERSION.test(pluginManifest.version)
      || typeof pluginManifest.minAppVersion !== "string" || !VERSION.test(pluginManifest.minAppVersion)) {
    reasons.push("Backed-up plugin manifest identity or version is invalid.");
  } else {
    const current = input.obsidianApiVersion.match(VERSION);
    const minimum = pluginManifest.minAppVersion.match(VERSION);
    if (!current || !minimum) reasons.push("Current Obsidian API version cannot be compared with the backup.");
    else {
      for (let index = 1; index <= 3; index += 1) {
        if (Number(current[index]) < Number(minimum[index])) {
          reasons.push(`Backup requires Obsidian ${pluginManifest.minAppVersion} or newer.`);
          break;
        }
        if (Number(current[index]) > Number(minimum[index])) break;
      }
    }
    if (pluginManifest.isDesktopOnly !== false && input.runtimePlatform !== "windows" && input.runtimePlatform !== "macos") {
      reasons.push("This backed-up plugin is not explicitly declared mobile-compatible.");
    }
  }
  if (reasons.length || !pluginManifest) return { status: "blocked", reasons };
  return {
    status: "ready",
    previousVersion: pluginManifest.version as string,
    plan: {
      pluginId: input.pluginId,
      releaseVersion: pluginManifest.version as string,
      runtimePlatform: input.runtimePlatform,
      targetDirectory: expectedTarget,
      assets,
      totalBytes,
      manifest: {
        id: pluginManifest.id as string,
        version: pluginManifest.version as string,
        minAppVersion: pluginManifest.minAppVersion as string,
      },
    },
  };
}
