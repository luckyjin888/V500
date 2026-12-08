# V500 Security and Privacy Policy

## 1. Scope and principles

This policy applies to V500 Core, the desktop application, Obsidian adapter, resource catalog, acquisition workflows and future hosted/community services.

Principles:
- Least privilege and data minimization.
- Explicit user consent for side effects.
- Preserve user data by default.
- Treat external resources as untrusted.
- Make evidence, limitations and uncertainty visible.
- Separate automated checks from human security review.

## 2. Data V500 must not collect by default

- Vault note bodies or private document contents.
- API keys, access tokens, cookies, passwords or private keys.
- Third-party plugin private settings or arbitrary data.json.
- Unrelated files from the user's device.
- Precise device/location data unrelated to a clearly explained feature.

A feature that genuinely requires user content must be separately designed, opt-in, narrowly scoped and documented before implementation. Do not silently send content to V500 or a third-party service.

## 3. Data categories and boundaries

| Data | Default handling |
|---|---|
| Public resource metadata | May be fetched from documented public sources; retain provenance and timestamps |
| Public GitHub/community metrics | Read-only, rate-limit-aware, labelled as activity signals |
| User favorites and private notes | Local/private by default; no public aggregation without explicit opt-in |
| Vault note contents | Not uploaded by default |
| API keys and credentials | Never collected into catalog or logs |
| Plugin runtime files | Only authorized allowlisted files may be changed by installer |
| Knowledge-base files | User-selected import target; license and conflict checks required |
| Diagnostics | Minimized, scrubbed and opt-in if they may contain user/environment data |

## 4. Resource trust and source validation

Before acquisition or execution, verify as applicable:
- Canonical source and publisher identity.
- Official release metadata.
- License and usage restrictions.
- Package checksum/signature where available.
- Resource ID and manifest consistency.
- Version and minimum host version.
- Archive paths and file size.
- Dependencies and declared permissions.
- Known vulnerabilities/advisories.
- Platform evidence.

Unknown is not the same as safe. A clean static scan does not prove absence of malicious behavior.

## 5. File and archive safety

- Resolve writes only inside an authorized destination.
- Reject absolute paths and traversal in Vault-relative operations.
- Validate archive entries before extraction.
- Enforce file-count and size limits.
- Reject or explicitly handle symlinks; never allow a symlink to escape the authorized root.
- Detect existing files and show conflicts before writing.
- Never silently overwrite or delete unrelated files.
- Stage downloads separately from live runtime files.
- Verify hashes and read back written files when applicable.

## 6. Installation and modification transactions

For supported plugin operations:
1. Inspect source and release.
2. Validate manifest, ID, version, compatibility, digest, path and size.
3. Show proposed changes and risk notes.
4. Back up only authorized files.
5. Stage files away from the live destination.
6. Obtain explicit user confirmation.
7. Commit the operation.
8. Read back and verify the result.
9. On failure, attempt conditional rollback and report the exact outcome.

The current Obsidian installer allowlist is manifest.json, main.js and optional styles.css. Do not claim it backs up arbitrary plugin settings, credentials or unknown files.

Enablement, disablement and uninstall of third-party plugins require separate host-API and authorization review. Do not silently edit host enablement state or plugin-private settings.

## 7. Knowledge-base and other-resource import

Before importing:
- Verify source and license.
- Show format, file count, size and target path.
- Check available space.
- Validate archive paths and file types.
- Detect duplicate/conflicting files.
- Preview destination.
- Obtain explicit confirmation.
- Preserve existing notes and unrelated files.
- Verify imported files and provide a recoverable failure path.

For external websites, SaaS, subscriptions, AI APIs and separately installed software, use an appropriate open/subscribe/connect/download/import/deploy action. Do not represent every resource as a local installation.

## 8. Risk and evaluation labels

Use explicit risk categories only when the methodology supports them. Show what was checked/not checked, source/date, automated or manual method, false-positive/false-negative limits and user permission/data exposure implications.

Keep separate:
- User satisfaction.
- V500 evaluation.
- Maintenance activity.
- Automated security findings.
- Human security review.

## 9. External AI and services

Before connecting a provider, disclose which prompt/file/metadata is sent, which provider receives it, retention/training implications under provider terms, cost/rate limits, credential handling and whether local/offline alternatives exist.

Store credentials using the runtime's supported secure storage mechanism. Never write credentials into resource catalog JSON, Vault notes, logs or source control.

## 10. Privacy controls and future hosted services

Before accounts, cloud sync, public reviews or analytics are introduced, define purpose limitation, data inventory, consent/opt-out, retention/deletion, export/correction, access control, incident response, abuse moderation and cross-border data handling where applicable.

Personal notes and ratings remain private unless the user deliberately publishes them through a separately reviewed feature.

## 11. Incident and failure handling

- Stop on unexpected path, permission or integrity errors.
- Do not continue a batch after an item leaves the system in an unknown state.
- Report partial success and rollback failure honestly.
- Preserve troubleshooting logs while redacting secrets and personal content.
- Provide a recovery path before retrying destructive operations.

## 12. Review checklist

Every PR affecting data, network access or filesystem operations must document data accessed/transmitted, permissions, files written/modified, source/license validation, path/archive protections, backup/rollback behavior, failure-path tests and platform limitations.
