# V500

V500 is the Obsidian runtime adapter of the single V500 product. The main repository remains the product source of truth; this TypeScript adapter lives in `mobile-plugin/`.

- Plugin ID: `cross-platform-manager`
- Display name: `V500`
- Current release version: `0.3.1`
- License: GPL-3.0-only

## Features in this adapter

- Open the V500 cross-category resource hub from the left ribbon, Settings, or command palette in a native Obsidian workspace tab (ItemView), not a modal window.
- Display the owner-provided invitation code `SP500` in a top-of-page referral banner, with a copy action and a registration link supplied by the user (`https://www.bsmkweb.net/register?ref=SP500`). The supplied registration entry uses `bsmkweb.net`, which differs from the commonly recognized `binance.com` main-site domain. Referral links may use dedicated entry or redirect domains; a different domain alone does not establish whether a link is genuine. The banner links directly to Binance's official Binance Verify page so users can check the domain and should rely on the official result and final registration page. The banner makes no promise of rewards or trading returns and does not claim Binance endorsement.
- Browse a starter catalogue of knowledge bases, dedicated Obsidian Vaults (with subcategories), open-source projects, AI models/services, software tools, workflows/agents, datasets, and templates/resources.
- View dated GitHub Stars, Forks, open Issues/PRs, latest Release, Release asset downloads (up to the latest 100 releases), license, archive status, and repository timestamps.
- Refresh GitHub metrics on demand through Obsidian's public requestUrl API; cache the result in V500's own Vault-local plugin data and sort by Stars, Release downloads, or recent pushes.
- Browse the existing plugin catalogue as one resource domain without removing its dedicated compatibility and safe-install workflow.
- Filter resources by type and industry, and search names, summaries, industries, and tasks.
- View industry-specific resource lists for available sectors such as video production, software development, finance, knowledge management, research, design, and CAD/engineering.
- View official/source links, editorial ordering rationale, type-specific V500 evaluation criteria, evidence status, and explicit unknown values for license, pricing, and maintenance where these have not been reviewed.
- Compare up to four selected resources side by side using available metadata; missing or unverified values are not inferred.
- Save local favorites, usage status, personal 1–5 ratings, and private notes in V500's own plugin data for the current Vault.
- Keep personal ratings and notes in V500's own plugin data; V500 does not send them to its own servers or include them in public/global rankings. If the user enables Obsidian settings sync, Obsidian may synchronize plugin data.
- Open a plugin's focused compatibility and verified single-install workflow directly from its plugin card in the unified resource hub; the focused flow skips redundant search, automatically inspects the latest eligible stable Release and verifies its assets, then presents the native install confirmation. There is no separate top-level plugin-catalogue entry.
- Review risk notes and separate Windows, macOS, iOS, iPadOS, and Android compatibility evidence.
- Check installation eligibility against the current runtime and evidence policy.
- Scan the active Vault's configured Obsidian plugin directory only after the user explicitly enables the local plugin inventory permission; default state is off. Read only plugin folders and `manifest.json` IDs, names, and versions; do not read plugin settings or data files.
- Compare the installed state and current version of each V500-catalogued plugin with its latest stable GitHub Release on demand. Uninstalled plugins show an install/details action; outdated plugins show an update action; newer local versions are never automatically downgraded. Plugins without a registered upstream remain latest-version unknown.
- Store the inventory permission only in V500's own plugin data. Revoking it stops inventory scans; it does not delete or alter third-party plugins.
- Check latest stable GitHub Releases for installed plugins whose upstream GitHub repositories are present in the V500 catalogue; unknown upstreams remain explicitly unchecked.
- Inspect up to 100 published stable historical GitHub Releases, including release dates and notes; draft and prerelease releases are excluded.
- Compare current and selected semantic versions to distinguish updates, same-version installs and downgrades.
- Persist per-plugin version locks in V500's own plugin data and block installation of a different version until the lock is changed or removed.
- Restore a prior V500-managed plugin version from a retained, SHA-256-verified allowlisted backup; the restore transaction first backs up the current allowlisted runtime files.
- Cache successful GitHub Release metadata in memory for five minutes, coalesce duplicate in-flight lookups, and serialize API requests to reduce repeated and burst traffic.
- Distinguish GitHub primary API quota exhaustion, secondary throttling, and other HTTP 403 access restrictions; show available retry/reset guidance rather than a generic error, and pause additional requests during a known cooldown.
- Download only allowlisted release assets and verify their GitHub-published SHA-256 digests.
- Validate the downloaded manifest, plugin ID, release version, and minimum Obsidian API version.
- Select individual plugins or use **全选当前筛选结果** in the resource hub, then run a sequential batch installation with one explicit batch confirmation and independent compatibility, release, digest, manifest, version-lock, backup, write-verification, and rollback checks per plugin.
- Continue processing later plugins when one selected plugin is skipped or fails, and show a per-plugin result report. Single-plugin installation remains available.\n- Select multiple knowledge bases and preflight all sources together, then confirm once to import eligible public GitHub repositories into `V500/Knowledge-Bases/<resource-id>/`; non-GitHub sites and unverifiable licenses remain external links.\n- Verify each imported file against its GitHub Git blob SHA-1 and expected size; skip hidden paths, symlinks, unsupported formats, oversized repositories and existing destinations. Imports are capped at 250 files, 5 MB per file and 25 MB total per repository.
- Stage verified files, back up existing `manifest.json`, `main.js`, and `styles.css`, verify writes, and attempt rollback if a live write fails.
- Preview and manage the current Vault's shared desired-plugin policy, including backup and restore workflows.

For each plugin that passes the gates, the installer writes only that plugin's allowlisted runtime files under the current Vault's configured `configDir/plugins/<plugin-id>/` directory. Valid upstream IDs such as `obsidian-git` are accepted; only V500's own `cross-platform-manager` ID is excluded to prevent self-overwrite. The current catalogue has no verified device-level platform entries, so installation remains blocked until evidence is added. It does not overwrite `data.json`, arbitrary plugin settings, unknown files, or enablement state. A user may need to enable/reload an installed plugin manually.

## Important product limits

- The bundled cross-category catalogue is an initial curated starter set. Its editorial order is not a live popularity ranking, benchmark score, or completed independent evaluation.
- Public accounts, cross-user reviews, public review moderation, global ranking aggregation, and a hosted recommendation backend are not implemented in this adapter.
- Personal ratings, favorites, usage states, and notes are local to this Vault and stored only in V500's own plugin data.
- GitHub community metrics are read-only public metadata, not unique users, installations, quality scores, or endorsements. Public API rate limits apply; unavailable fields remain unknown.
- Resource metadata is not continuously synchronized; each record shows its catalogue date, explicit verification date (or “not verified”), and evidence status. Unknown fields remain unknown.
- Batch plugin installation is available as a sequential operation, not an atomic all-or-nothing transaction. A failure in one plugin does not undo successful earlier installations; each item has its own backup and rollback attempt.
- It does not enable, disable, or uninstall third-party plugins. Use Obsidian's native Community plugins controls for those lifecycle actions.
- It does not back up or restore arbitrary third-party plugin settings or credentials. Historical rollback only uses V500-created backups of `manifest.json`, `main.js`, and optional `styles.css`.
- It does not synchronize plugin binaries, settings, credentials, or enablement between devices.
- Knowledge-base records can be selected together and acquired through the guarded GitHub repository importer when the source is a public GitHub repository with an SPDX license GitHub can verify. The importer accepts Markdown, Canvas, text, CSV/JSON/YAML, PDF and common raster image files; it caps each repository at 250 files / 25 MB total / 5 MB per file, verifies each downloaded Git blob SHA-1, refuses existing destination folders, skips symlinks/hidden paths/unsupported files and never overwrites existing Vault content. Website-only sources, unknown licenses, truncated trees and unsupported sources are skipped and can still be opened in a browser. Imports go to `V500/Knowledge-Bases/<resource-id>/` in the current Vault.
- Inventory permission covers only the active Vault's configured Obsidian plugin directory. It does not inspect the enablement list or report whether third-party plugins are enabled/disabled; use Obsidian's native Community plugins settings for that state.
- It manages only the current Vault; it cannot manage other Vaults.

## Platform compatibility and safety

The manifest sets `isDesktopOnly: false` because the adapter is written against Obsidian's cross-platform APIs. This is **not** a claim that every platform has been physically tested.

Catalogue entries marked `declared_unverified`, `unknown`, or `incompatible` are blocked by the installation policy. Do not change entries to `verified` merely to enable installation.

CI on Windows, macOS, and Ubuntu tests build and helper behavior on those runners. It does not prove runtime compatibility in Obsidian on Windows, macOS, iPhone, iPad, or Android. Record device model, OS version, Obsidian version, plugin version, test steps, and results before making platform claims.

## Network and privacy

- The resource hub uses bundled catalogue data and does not need a network connection to display it.
- Opening official/source links is an explicit user action.
- The adapter contacts GitHub's public API to inspect a selected plugin repository's latest stable release and downloads only allowlisted release assets required for a user-requested installation.
- It does not send Vault note contents, personal resource notes, ratings, API keys, cookies, or private plugin settings to the project.
- It does not include client-side telemetry.
- The current Vault is modified only when the user confirms an installation or explicitly saves/restores the shared plugin policy. Personal resource state is stored by V500 in its own `data.json`.

## Build and package

Requires Node.js 20+, npm, and Python 3.

For Community Directory build verification, the repository root exposes:

```sh
npm install
npm run build
```

For adapter development and test packaging:

```sh
cd mobile-plugin
npm install
npm run verify
```

The CI workflow packages a flat ZIP containing `main.js`, `manifest.json`, and `styles.css` when present. The Actions artifact is a test package, not a formal GitHub Release or an approved Community Directory listing.

## Official release status

A GitHub Release is separate from Obsidian's Community Directory review and in-app Browse availability. Do not claim official directory approval until Obsidian accepts the listing.


## Resource-root storage boundary

The shared storage specification is [`../docs/RESOURCE_STORAGE_AND_INSTALLATION.md`](../docs/RESOURCE_STORAGE_AND_INSTALLATION.md). The default Obsidian resource root is planned as `V500/` at the active Vault root for knowledge bases, other downloadable resources, V500 metadata, and authorized plugin backups. Live plugin runtime files must remain under the Obsidian-configured `plugins/<plugin-id>/` directory. The current adapter does not yet expose a user-configurable resource-root setting or resource-root migration; this architecture document must not be read as a claim that those features have shipped.
