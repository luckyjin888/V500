export interface VersionLock {
  version: string;
  lockedAt: string;
}

const STABLE_VERSION = /^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$/;

export function compareStableVersions(left: string, right: string): number | null {
  const a = left.match(STABLE_VERSION);
  const b = right.match(STABLE_VERSION);
  if (!a || !b) return null;
  for (let index = 1; index <= 3; index += 1) {
    const leftPart = Number(a[index]);
    const rightPart = Number(b[index]);
    if (leftPart !== rightPart) return leftPart < rightPart ? -1 : 1;
  }
  return 0;
}

export function getVersionChangeKind(current: string | null, target: string): "install" | "update" | "downgrade" | "same" | "unknown" {
  if (!current) return "install";
  const comparison = compareStableVersions(current, target);
  if (comparison === null) return "unknown";
  if (comparison < 0) return "update";
  if (comparison > 0) return "downgrade";
  return "same";
}

export function canInstallLockedVersion(
  targetVersion: string,
  lock: VersionLock | null | undefined,
): { allowed: boolean; reason: string | null } {
  if (!lock) return { allowed: true, reason: null };
  if (targetVersion === lock.version) return { allowed: true, reason: null };
  return {
    allowed: false,
    reason: `Version ${lock.version} is locked. Unlock or change the lock before installing ${targetVersion}.`,
  };
}
