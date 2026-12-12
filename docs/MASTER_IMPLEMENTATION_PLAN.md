# V500 Master Implementation Plan

> Actionable work register for the unified V500 product. Status is updated from source code, tests, PRs and device evidence—not from roadmap wording alone.

## 1. Product structure

V500 has one product core and three top-level resource categories:

| Category | Subtypes |
|---|---|
| Plugins | Obsidian plugins, IDE/editor extensions, browser extensions, desktop and other host plugins |
| Knowledge Bases | CAD/engineering, finance/quant, AI/LLM, software, research, business, education and other professional knowledge collections |
| Other Digital Resources | Open-source projects, AI models/services, software/tools, workflows/agents, datasets, templates/assets/resource packs |

Search, recommendations, evidence, evaluations, comparisons, favorites and user-library services are shared platform capabilities—not additional resource categories and not separate products.

## 2. Status vocabulary

- Implemented: implementation exists in the current source tree.
- Automated-tested: named automated checks pass on the relevant commit.
- Device-tested: a repeatable test is recorded with device, OS and host-app versions.
- In development: an active branch/PR implements the feature.
- Planned: accepted product requirement, not yet implemented.
- Needs evaluation: feasibility, API, license, privacy or design must be researched.
- Platform-limited: available only on some runtime forms or platforms.
- Blocked: dependency or risk prevents safe implementation.

Do not mark a feature complete because a design document exists.

## 3. Existing capability baseline (0.2.5 repository evidence)

The repository already contains:
- Shared plugin catalogue and schema.
- Shared resource catalogue and schema for knowledge bases and other resource subtypes.
- Plugin intelligence and compatibility evidence modules.
- Desktop-side plugin discovery/inspection and install transaction tooling.
- Obsidian adapter catalogue browsing, resource filters, personal local library data, limited comparison and GitHub community metadata refresh.
- Obsidian single-plugin verified installation workflow with staging, allowlisted files, backup and rollback attempts; sequential multi-select plugin installation with one explicit batch confirmation and per-plugin result reporting.
- Shared plugin-policy preview/save/restore functions.
- Python unit tests, adapter helper tests, type-check, runtime API checks, build and package workflows.

Current adapter documentation says it does not yet provide a complete public reviews/ranking backend, full cross-source knowledge-base import beyond the guarded GitHub repository importer (which is limited to allowlisted file types and size caps), arbitrary third-party plugin settings backup, cross-device binary/settings sync, or full lifecycle management of other plugins. Custom resource-root setting/migration and broader archive/cross-source knowledge-base import remain unimplemented; the current Obsidian adapter supports the guarded GitHub repository importer documented below.

This is a documentation/source-level inventory, not a full line-by-line audit of every UI path.

## 4. Work register

### A. Product governance and shared foundations

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| CORE-01 | Maintain one V500 product identity and three top-level categories | Documented | README, overview, roadmap, schemas and UI use the same hierarchy |
| CORE-02 | Audit desktop, shared and adapter modules before refactoring | Planned | Inventory lists reuse, gaps, dependencies and tests |
| CORE-03 | Define versioned common resource envelope | Needs evaluation | Stable ID, type/subtype, canonical source, provenance, freshness and schema version |
| CORE-04 | Define type-specific schemas | Partial | Schema validation, examples and migration rules for each supported subtype |
| CORE-05 | Resource identity, aliases, deduplication and history | Planned | Same resource sources link correctly; distinct project/service/plugin identities remain distinct |
| CORE-06 | Field-level provenance and freshness | Planned | Mutable facts include source URL, collected/verified timestamps and evidence status |
| CORE-07 | Shared service and adapter contracts | Needs evaluation | Core can be tested without Obsidian APIs; adapters use supported host APIs |

### B. Plugins

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| PLUG-01 | Complete plugin profile and source evidence | Partial | Version, author, license, source, release and known gaps |
| PLUG-02 | Community metrics with timestamps | Partial | Metrics are sourced and never labelled quality |
| PLUG-03 | Feature taxonomy and tags | Partial | Filter by platform, task, category and use case |
| PLUG-04 | Similar-plugin and overlap detection | Partial | Explain similarity evidence; do not equate overlap with conflict |
| PLUG-05 | Dependency and conflict graph | Planned | Distinguish verified, upstream-declared, user-reported and inferred |
| PLUG-06 | Default plugin-role recommendations | Planned | Explain coverage, overlap and trade-offs; user may keep duplicates |
| PLUG-07 | Compatibility evidence by host/platform | Partial | Host version, OS/device, source and verification date |
| PLUG-08 | Safe single-plugin install transaction from the unified resource hub | In development (existing transaction is being integrated into resource cards) | Select one plugin card and launch its focused install flow; source/release/manifest/hash/path/size checks, compatibility preflight, explicit confirmation, allowlisted backup, write verification and rollback |
| PLUG-09 | Batch plugin installation | In development (this PR) | Select all/current filtered results or individual plugins; one explicit batch confirmation; sequential per-plugin preflight, release/hash/manifest checks, version locks, independent backup/rollback, continue-on-error and per-item report. Dependency ordering remains future work. Current starter catalogue still needs device-level verified compatibility evidence before plugins can pass the installation gate |
| PLUG-10 | Enable/disable/uninstall lifecycle | Needs API/safety evaluation | Supported host API, confirmation and recoverable operation; no silent config edits |
| PLUG-11 | Backup/restore | Partial | Scoped allowlist, integrity check, version metadata and tested recovery |
| PLUG-12 | Update and maintenance alerts | Partial | Current-Vault dashboard checks latest stable releases for catalogued upstreams; full opt-in maintenance/security notifications remain planned |
| PLUG-13 | Preserve third-party private settings | Required invariant | Never modify arbitrary data.json, credentials or unknown files |
| PLUG-14 | Historical plugin versions, version locks and safe rollback | In development (0.2.4 PR) | Inspect up to 100 stable releases, compare versions, persist per-plugin locks, verify selected release digests/manifests, and restore only V500-managed allowlisted backups with a new pre-restore backup |

### C. Knowledge Bases

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| KB-01 | Knowledge-base taxonomy | Partial | Domain, format, scale and use-case filters coexist |
| KB-02 | Knowledge-base profile | Partial | Scope, structure, file count, size, format, source, license and freshness |
| KB-03 | Large/multi-terabyte resource discovery | Planned | Measured size, transfer method, storage requirements and source evidence |
| KB-04 | Quality evaluation | Planned | Accuracy, completeness, coverage, freshness, provenance and searchability |
| KB-05 | License and source verification | Planned | Import eligibility is distinct from catalog visibility |
| KB-06 | Download and staging | Planned | Size limits, free-space checks, integrity checks and resumability where feasible |
| KB-07 | Safe Vault import | Planned | Preview, path validation, conflict detection, confirmation and no silent overwrite |
| KB-08 | Updates and version history | Planned | Track source changes while preserving local user edits |
| KB-09 | RAG readiness and indexing analysis | Needs evaluation | Optional chunking/metadata/indexing checks; local vs external processing disclosed |

### D. Other Digital Resources

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| OTH-01 | Open-source project profiles | Partial | Repo, license, release, maintenance and evidence |
| OTH-02 | AI model/service profiles | Planned | Capability, modalities, context, API, price, rate limits and privacy |
| OTH-03 | Software/tool profiles | Planned | Platform, version, price, license, privacy and official acquisition |
| OTH-04 | Workflow/agent profiles | Planned | Steps, dependencies, permissions, cost, execution and recovery |
| OTH-05 | Dataset profiles | Planned | Source, schema, size, time coverage, quality, bias and license |
| OTH-06 | Template/asset profiles | Partial | Preview, format, compatibility, dependencies and license |
| OTH-07 | Type-aware acquisition actions | Planned | Open/subscribe/download/import/connect/deploy—not universal install |
| OTH-08 | Related-resource links | Planned | Evidence-backed model/dataset/tool/workflow/project relationships |

### E. Shared discovery and platform services

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| SH-01 | Global search across three categories | Partial | Category-aware results, filters and stable links |
| SH-02 | Industry and task taxonomy | Partial | Versioned multi-label taxonomy |
| SH-03 | Home-page discovery | Partial | Three category entry points, search, editorial selections and freshness |
| SH-04 | Type-specific rankings | Planned | Method, time window, sample size and confidence disclosed |
| SH-05 | Cross-type recommendations | Planned | Explain complementarity/use-case fit; never mix incompatible raw scores |
| SH-06 | Same-type comparison | Partial | Type-specific comparable fields and missing-data labels |
| SH-07 | Relationship graph | Planned | Similar, alternative, complement, dependency and integration edges carry evidence |
| SH-08 | User favorites and lists | Partial | Private local state and no accidental publication |
| SH-09 | Public reviews and moderation | Planned | Accounts, anti-abuse, reporting, moderation and privacy governance |
| SH-10 | Update/security/price notifications | Planned | User opt-in, source, timestamp and preferences |
| SH-11 | Source ingestion and deduplication | Planned | Rate limits, license checks, provenance, freshness and retry observability |

### F. Storage and resource acquisition

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| STO-01 | Separate live plugin runtime from resource storage | Architecture defined | Obsidian plugins stay in configured plugin directory |
| STO-02 | Default Vault resource root V500/ | Architecture defined | Non-destructive, lazy folder creation |
| STO-03 | Configurable Vault-relative resource root | Planned | Versioned setting; path validation; default V500 |
| STO-04 | Safe resource-root migration | Planned | Preview, confirmation, copy, verification, config update, preserve source |
| STO-05 | Plugin backup placement under V500 | Planned | Preserve current allowlist and rollback guarantees |
| STO-06 | Knowledge-base import pipeline | Planned | License/source/size/archive/path/conflict checks |
| STO-07 | Other-resource downloads | Planned | Per-type action and staging/cleanup policy |
| STO-08 | Cache/index management | Needs evaluation | Clear ownership, rebuildability, storage limits and privacy controls |

### G. Evaluation, safety and privacy

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| TR-01 | Separate user ratings, V500 reviews, maintenance and security | Architecture defined | UI/data keep independent evidence streams |
| TR-02 | Public evaluation methodology | Planned | Type-specific rubric, version, date, sample and evidence |
| TR-03 | License governance | Planned | Unknown/restricted licenses are not mislabelled open source |
| TR-04 | Automated security checks | Partial | Findings include method/date/limits; no “scan passed = safe” claim |
| TR-05 | Manual security review workflow | Planned | Reviewer, scope, evidence and date recorded |
| TR-06 | Privacy and data minimization | Required invariant | No Vault note upload or secrets collection by default |
| TR-07 | Safe file operations | Partial | Allowlist, path traversal protection, backup, confirmation and rollback tests |

### H. Runtime adapters and quality

| ID | Work item | Initial status | Acceptance criteria |
|---|---|---|---|
| AD-01 | Desktop adapter inventory and parity map | Needs evaluation | Actual capabilities and OS-specific dependencies documented |
| AD-02 | Obsidian unified three-category entry | Partial | Shared category names and resource semantics |
| AD-03 | Obsidian settings and navigation | Partial | Host-native UI; no unsupported filesystem APIs |
| AD-04 | Platform compatibility evidence | Partial | Separate macOS/Windows/iOS/iPadOS/Android evidence |
| QA-01 | Python tests and static checks | Existing CI workflow | Matrix on Ubuntu/macOS/Windows and Python 3.10–3.12 |
| QA-02 | Obsidian typecheck/helper/build/package | Existing CI workflow | Matrix on Ubuntu/macOS/Windows |
| QA-03 | Architecture documentation validation | Added in this PR; CI pending | Required docs and local links validated |
| QA-04 | Manual device smoke tests | Evidence incomplete | Device model, OS, Obsidian version, date and result |
| QA-05 | Release readiness and official submission | Not complete until approved | Release gates and Community Directory approval evidence |

## 5. Dependency-aware implementation sequence

1. Audit and protect existing behavior: inventory modules and tests; preserve plugin catalog, install transaction, backup and rollback.
2. Unify product contract: settle three-category taxonomy, common resource envelope, type schemas and provenance.
3. Improve resource catalog: add subtype records and source/freshness validation without breaking existing plugin records.
4. Build discovery services: global search, taxonomy, detail pages and same-type comparison.
5. Build evidence and evaluation: user feedback, V500 reviews, maintenance and security as separate streams.
6. Add knowledge-base acquisition: license-aware download/import and safe Vault path handling.
7. Add type-aware other-resource actions: connect, open, subscribe, download, import or deploy.
8. Expand plugin lifecycle: batch preflight and operations only after transaction and host API safety are proven.
9. Build explainable recommendations and rankings only after evidence coverage is adequate.
10. Expand runtime parity: desktop and Obsidian feature matrices; device-specific validation.
11. Add community/hosted services only after authentication, moderation, privacy, retention and operational design.

Parallel work is allowed when dependencies are satisfied. Do not start by rewriting all existing code into a new folder structure.

## 6. Release and governance gates

Every implementation PR must include requirement IDs and scope, existing modules inspected/reused, data migration impact, automated tests and actual results, security/privacy impact, platform impact and user-visible status updates.

CI is GitHub Actions automation; it is not replaced by code reading. A local/static review must never be described as a GitHub CI pass. CR is a separate review of design, security, maintainability and requirements coverage.

No direct main changes, PR merges, formal tags/releases or Community Directory submissions without explicit authorization.

## 7. Tracking rule

Update this register when work is merged or validated. An open PR means in development, not implemented. A configured workflow is not a passing CI result. A desktop CI build does not prove mobile device compatibility.
