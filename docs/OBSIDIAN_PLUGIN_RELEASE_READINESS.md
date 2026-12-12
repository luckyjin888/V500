# V500 Obsidian Distribution — Release Readiness

Last reviewed: 2026-12-12

## Source of truth

- `luckyjin888/V500` is the single product repository.
- Obsidian runtime source is in `mobile-plugin/`; shared catalogues are in `shared/`.
- Root `manifest.json`, `versions.json`, `styles.css`, and GitHub Release assets are the Community Plugin distribution surface.
- The root `npm run build` assembles the distribution bundle from the TypeScript adapter.
- The Python desktop manager remains a separate runtime form in the same repository.

## 0.4.0 scope

- Native Obsidian resource hub with AdminLTE-inspired responsive layout.
- Prominent Binance referral banner retained separately from resource discovery.
- Cross-category resource catalogue, search, industry/category filters, and community activity snapshots.
- Local favorites, personal usage status, ratings, private notes, and clipboard JSON export.
- Search covers names, summaries, tasks, industries, license, pricing, maintenance, and evidence metadata.
- Side-by-side comparison of up to four resources.
- Current-Vault plugin inventory only after explicit consent.
- Stable-release inspection, SHA-256 and manifest verification, staged installation, allowlisted file backup, read-back verification, and rollback attempts.
- Sequential batch installation with per-plugin outcomes; plugins are not automatically enabled.
- Shared plugin policy preview/save/backup/restore workflows.

## Explicit limitations

- Knowledge-base bulk download/import remains disabled because the current public download path cannot guarantee bounded memory use.
- No global accounts, hosted public ratings, cross-user ranking aggregation, or hosted recommendation backend.
- No third-party plugin enable/disable/uninstall workflow.
- No backup or synchronization of arbitrary third-party plugin settings, credentials, or plugin-private data.
- No cross-device synchronization of plugin binaries, private settings, or enablement state.
- No claim of physical platform compatibility from CI alone.

## Security gates

1. Use supported Obsidian APIs and the active Vault's configured `configDir`.
2. Do not read note bodies, credentials, cookies, API keys, or third-party `data.json`.
3. Require explicit consent before scanning current-Vault plugin inventory.
4. Verify canonical source, stable release, manifest identity, compatibility evidence, asset digest, and destination path before writes.
5. Stage files separately, back up only allowlisted runtime files, verify writes, and attempt conditional rollback.
6. Stop on path, integrity, permission, backup, or rollback uncertainty.
7. Never automatically enable a newly installed plugin.
8. Treat user ratings, notes, and clipboard exports as private data.
9. Keep Binance promotional content visible but clearly separate from V500 resource assessments.

## Automated and physical verification

- Run root release metadata validation and adapter verification.
- Run CI on Windows, macOS, and Ubuntu.
- Inspect every job for the exact release-candidate commit.
- Build the final root distribution and validate the three release assets.
- Complete `docs/OBSIDIAN_DEVICE_SMOKE_TEST.md` on each claimed platform.
- Report CI and physical-device evidence separately.

A GitHub Release is not the same as approval in the Obsidian Community Plugin Directory. Do not claim directory approval unless independently confirmed.
