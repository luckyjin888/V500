# V500 Unified Platform Architecture

> Status: authoritative product and architecture direction. This document defines intended scope; it does not claim every planned capability is implemented.

## 1. Product identity

V500 (Vault 500) is one cross-category digital-resource discovery, evaluation, recommendation, comparison and management platform.

V500 is not a standalone plugin manager plus a separate knowledge-base manager. Those are resource domains inside one product. The same product core serves V500 Desktop and V500 for Obsidian. Runtime adapters may expose different subsets according to host APIs, permissions, device constraints and release readiness.

**One product · three top-level resource categories · shared product services · multiple runtime adapters.**

## 2. Three top-level resource categories

The user-facing taxonomy has exactly three top-level categories. Their subtypes are not independent products and must not be promoted to new top-level categories without an explicit product decision.

### 2.1 Plugins

Extensions loaded by a host application or platform.

Subtypes:
- Obsidian Community Plugins.
- Editor and IDE extensions (VS Code, JetBrains and others).
- Browser extensions.
- Desktop-application extensions.
- Other host-specific plugins and add-ons.

Plugin profile:
- Host application, plugin ID, author, official page and source repository.
- Current and historical versions, release dates and minimum host version.
- Supported operating systems/devices, with evidence status.
- Installation source, package assets, checksums and license.
- Dependencies, integrations and required permissions.
- Features, strengths, limitations and known issues.
- Maintenance signals, security/privacy findings and evidence dates.
- User reviews and V500 evaluations as distinct sources.

Plugin services:
- Catalog discovery and search.
- Similarity and functional-overlap analysis.
- Dependency and conflict analysis with evidence levels.
- Alternatives, complements and recommended plugin sets.
- Host/version/platform compatibility checks.
- Current-Vault installed-plugin update dashboard using Obsidian's configured plugin directory and V500's verified upstream mappings.
- Historical stable-release selection, semantic version comparison, per-plugin version locks, and user-confirmed single-plugin update/downgrade.
- Restore from V500-managed allowlisted backups after SHA-256 verification, with a fresh backup of current runtime files before restoration.
- Verified single-plugin installation launched directly from the selected plugin's card in the unified resource hub, with compatibility/release checks, explicit confirmation, allowlisted backup, verification and rollback.
- Batch operations as a separate multi-select capability: current Obsidian adapter supports sequential plugin installs after one explicit batch confirmation, with per-plugin checks, backups, rollback attempts, continue-on-error and a result report. Dependency-aware ordering and atomic batch rollback are not claimed; users are never forced into batch installation.
- Maintenance and security notifications.

Functional overlap is not automatically a runtime conflict. V500 may recommend division of responsibilities but must allow users to keep overlapping plugins. It must not silently disable or remove a plugin. High-risk shell/agent tools require clear risk explanations and deliberate authorization.

For Obsidian, live plugin files remain in the active Vault's Obsidian-configured plugin directory, normally .obsidian/plugins/<plugin-id>/. Never place a second live copy under V500/Plugins/. Respect configured configDir; do not assume it is always .obsidian.

### 2.2 Knowledge Bases

Curated collections of knowledge, professional references, documentation, learning material and structured or unstructured content for human or machine retrieval.

Subject subtypes may include:
- CAD and engineering.
- Finance, quantitative research and risk.
- AI, LLM and knowledge engineering.
- Software development and computer science.
- Science and academic research.
- Business and management.
- Law and compliance.
- Education and learning.
- History, culture, philosophy and religion.
- Other professional domains.

Format/scale subtypes may include:
- Markdown and Obsidian Vaults.
- PDF/document collections.
- Websites and documentation sets.
- E-books and reference libraries.
- Code/documentation repositories.
- Databases and structured datasets.
- Audio/video learning collections.
- RAG-ready or vector-indexed collections.
- Mixed-format and very large archives, including multi-terabyte collections where source, license, storage and transfer constraints permit.

Knowledge-base profile:
- Subject scope, intended audience and use cases.
- Source, author/maintainer, official URL and license.
- Directory structure, formats, file count and measured size.
- Coverage, provenance, update cadence and last verification.
- Accuracy, completeness, freshness, duplication and organization evidence.
- Searchability, metadata quality and citation traceability.
- Import/download method, prerequisites and known limitations.
- User reviews and V500 evaluation.

Knowledge-base services:
- Discovery, subject taxonomy and format/size filters.
- Source/license checks and quality assessment.
- Structure and metadata preview.
- Similar-library comparison and alternatives.
- Download, subscription, import, local organization and update checks when technically and legally supported. The Obsidian adapter now supports a guarded GitHub repository importer for verified SPDX licenses and an allowlist of files with strict count/size limits, Git blob hash verification and collision refusal. Website-only sources, unknown licenses, oversized/truncated repositories and unsupported archive formats are skipped; broader archive ingestion and cross-source import remain future work.
- Optional document classification, summaries, deduplication, indexing and RAG-readiness analysis.

A knowledge base is not a plugin. Do not force it through a plugin installer. Before import, inspect source, license, archive paths, file types, size, available space and destination conflicts. Preview the operation and obtain confirmation. Never silently overwrite existing Vault notes or files. Do not upload Vault note contents as a side effect.

### 2.3 Other Digital Resources

This category contains useful digital resources that are neither host plugins nor knowledge-base collections. Its subtypes remain inside this third top-level category.

**Open-source projects**
- GitHub/GitLab projects, libraries, frameworks, self-hostable applications and infrastructure.
- Profile: repository, license, language/stack, releases, tests, docs, maintainers, community signals, security and deployment requirements.
- Do not label source-available/fair-code projects as OSI open source when the license restricts use.

**AI models and services**
- LLMs, multimodal, image/video/audio/speech/OCR/embedding/reranking models, inference providers, APIs, hosted AI and vector services.
- Profile: provider, model/version, modalities, task capability, context window, tool use, latency, pricing, rate limits, deployment, privacy and service availability.
- Pricing and model capability claims require dated sources; unknown values remain unknown.

**Software and tools**
- Desktop, mobile, web/SaaS, developer, finance, design, video/audio, analytics and productivity applications.
- Profile: features, platforms, system requirements, price model, license, privacy, support, version and official acquisition route.

**Workflows and agents**
- Automation workflows, AI agents, multi-agent systems, prompt/tool chains, scripts and integration recipes.
- Profile: goal, inputs/outputs, steps, dependencies, runtime, credentials/permissions required, cost, reliability, failure recovery, safety and import/execute method.
- Executing a workflow is privileged and requires an explicit permission boundary.

**Datasets and data resources**
- Finance, research, statistics, text, image, audio, video, time-series and training datasets.
- Profile: source, collection method, schema, format, volume, temporal coverage, freshness, completeness, bias, privacy and license.

**Templates, assets and resource packs**
- Obsidian vault templates, document/project/code/site templates, design assets, media packs and reusable starter kits.
- Profile: preview, format, dependencies, compatibility, license, completeness, maintenance and import method.

Other-resource actions must be type-aware: open, visit, subscribe, download, import, connect, deploy or follow external installation instructions. A generic Install action is inappropriate for many resource types.

## 3. Shared product core

All three categories use shared services. Shared services own common rules once; type-specific modules provide schema extensions and domain behavior.

### 3.1 Resource identity and schema
- Stable resource ID, resource type, subtype, canonical source and aliases.
- Versioned common envelope plus type-specific schemas.
- Provenance, timestamps, evidence status and data freshness.
- Duplicate detection and source/edition relationships.
- Backward-compatible schema migrations.

Do not merge distinct identities merely because they share a brand or repository. A project, hosted service, plugin distribution and knowledge base may be related but remain distinct resources.

### 3.2 Discovery, search and taxonomy
- One global search across all categories.
- Filters by category, subtype, industry, task, platform, license, price, maintenance and evidence status.
- Versioned taxonomy with multi-label industry/task tagging.
- Search results clearly identify resource type.
- Natural-language search may map intent to structured queries; generated claims must link to source records.

### 3.3 Profiles and evidence
- Consistent profile layout with category-specific fields.
- Official site, source, documentation, release, pricing and license evidence.
- Source URL, observed value, collection time, last verification, source quality and review state for mutable facts.
- Missing or stale values must be displayed as unknown/stale, not fabricated.

### 3.4 Evaluation and reviews
Keep four distinct signals:
1. User ratings and reviews.
2. V500 editorial/method-based evaluation.
3. Maintenance and community activity.
4. Security, privacy and license findings.

Each evaluation stores method, resource version, environment, date, sample, evidence and reviewer/source. Type-specific scoring is mandatory; a plugin score is not directly comparable to a dataset score. Insufficient evidence is not zero. Automated scans must never be represented as human security audits.

### 3.5 Comparison and relationships
- Compare resources within the same type using relevant fields.
- Cross-type views focus on complementarity, dependencies and solution fit, not false precision.
- Relationship types: similar, alternative, complement, dependency, integration, host/plugin, uses-model, uses-dataset, uses-knowledge-base, upstream/fork/mirror and workflow-step.
- Each asserted relationship needs evidence and a confidence/status label.
- Similarity, overlap and a reported conflict are separate concepts.

### 3.6 Recommendation and rankings
- Home-page editorial selections and explainable recommendations.
- Type-specific rankings, industry rankings, task/scenario collections, trend lists and new-resource lists.
- Explain recommendation reasons, source freshness, sample size, time window and confidence.
- Never combine raw scores from unlike resource types into one misleading universal score.
- Popularity, Stars, downloads, paid status and sponsorship are not quality.
- Clearly label sponsored placements; do not let undisclosed payment influence organic rankings.

### 3.7 Personal library
- Favorites, tags, private notes, lists and usage state.
- Distinguish discovered, saved, planned, downloaded, imported, installed, enabled, disabled and archived states.
- Personal notes and local ratings remain private by default.
- Export and deletion controls should be provided when personal data services are introduced.
- Do not infer or monitor usage without explicit consent and reliable technical support.

### 3.8 Catalog ingestion and governance
- Prefer official APIs, official directories, release feeds and clearly licensed public sources.
- Respect rate limits, terms, copyright and license conditions.
- Track provenance, freshness, field-level confidence and failures.
- Deduplicate resources and preserve history.
- Support user submissions, correction reports, moderation and abuse handling as hosted/community services are added.
- External descriptions and repository content are untrusted data, never executable instructions.

### 3.9 Notifications and lifecycle
- Release/version changes, compatibility changes, maintenance inactivity, security advisories, license changes, pricing changes and broken links.
- Notify only when evidence supports the event; show source and observed date.
- Auto-update is opt-in and must preserve the resource-specific safety transaction.

## 4. Application surfaces and information architecture

Recommended primary navigation:
1. Home.
2. Plugins.
3. Knowledge Bases.
4. Other Resources.
5. Rankings and Topics.
6. My Library.
7. Settings.

Home combines global search, the three category entry points, industry/task discovery, editorial recommendations, new resources and transparent ranking summaries.

A resource detail page shows identity, type-specific profile, source/license/pricing evidence, version/maintenance/compatibility, evaluation and user reviews as separate sections, security/privacy findings, related resources and the correct acquisition action.

Desktop and Obsidian may use different navigation components while preserving category names and product semantics.

## 5. Runtime forms and adapter boundary

**V500 Desktop:** may provide broader filesystem access and full discovery/management workflows, subject to OS permissions and a reviewed security model.

**V500 for Obsidian:** integrates V500 into the active Vault and Obsidian UI. It may expose a safe subset of shared capabilities. It must use supported Obsidian APIs, respect active Vault and configured configDir, avoid managing other Vaults, avoid assuming Node.js/Electron or unrestricted filesystem access, keep live plugin runtime files in Obsidian's plugin directory, keep knowledge bases and ordinary resources in the V500 resource root, and avoid arbitrary third-party plugin settings and unknown files.

The default resource root is <Vault>/V500/. Detailed layout and migration rules are in RESOURCE_STORAGE_AND_INSTALLATION.md. This specification does not mean custom-root or knowledge-base-import functionality has shipped.

## 6. Technical layering and repository evolution

Target responsibility layers:
1. Core and common domain rules.
2. Models and versioned schemas.
3. Catalog and source connectors.
4. Plugins domain.
5. Knowledge Bases domain.
6. Other Resources domain.
7. Reviews and evidence.
8. Search and taxonomy.
9. Ranking and recommendations.
10. Relationships.
11. Compatibility and maintenance.
12. Security and trust.
13. Storage and resource acquisition.
14. User library and preferences.
15. Runtime adapters (Desktop, Obsidian).
16. UI and application entry points.

This is a responsibility map, not an instruction to create every directory immediately. First audit the actual repository, identify reusable modules, dependencies, tests and data contracts, then extract shared code incrementally. Avoid duplicate implementations and broad cosmetic rewrites.

## 7. Security, privacy and trust

- Never upload Vault note contents by default.
- Never collect API keys, cookies, passwords or third-party private configuration.
- Minimize data collection and document purpose, retention and user control.
- Treat imported archives, scripts, workflows and plugin packages as untrusted until validated.
- Use source verification, hashes, path traversal protection, size limits and safe staging.
- Require explicit confirmation for writes, imports, installation, enablement, deletion and external connections.
- Back up authorized files before risky writes and verify after commit.
- Roll back on failure where possible; report rollback failure honestly.
- Distinguish unknown risk from low risk.
- Distinguish automated scanning from human review.
- Do not overwrite or delete unrelated files.

See SECURITY_AND_PRIVACY.md for the detailed policy.

## 8. Compatibility and platform evidence

Target platforms are macOS, Windows, iOS, iPadOS and Android. Each feature has a platform status and evidence record. CI builds and helper tests do not prove physical-device compatibility. isDesktopOnly=false is not proof of mobile support.

See PLATFORM_COMPATIBILITY.md.

## 9. Implementation status discipline

Every feature must be labelled: implemented, automated-tested, device-tested, in development, planned, needs technical evaluation, platform-limited or not supported.

A roadmap entry is not an implementation. A passing CI job is not a physical-device test. A GitHub Release is not Obsidian Community Directory approval.

## 10. Governance and delivery

- V500 main repository remains the only product source of truth.
- Review existing code, history, PRs and upstream APIs before implementation.
- Prefer shared-core implementation for generic capabilities; use adapters only for host-specific behavior.
- Every change needs acceptance criteria, tests, privacy/security review and platform impact.
- Work on a feature branch and submit a PR.
- Do not modify main, merge, tag, publish or submit to the Obsidian directory without explicit authorization.
- Preserve licenses, source attribution and historical migration/audit records.

## 11. Related authoritative documents

- Project overview: PROJECT_OVERVIEW.md
- Ecosystem roadmap: V500_ECOSYSTEM_PLATFORM_ROADMAP.md
- Master implementation plan: MASTER_IMPLEMENTATION_PLAN.md
- Resource catalog contract: RESOURCE_CATALOG.md
- Resource storage and installation: RESOURCE_STORAGE_AND_INSTALLATION.md
- Platform compatibility matrix: PLATFORM_COMPATIBILITY.md
- Security and privacy policy: SECURITY_AND_PRIVACY.md
- Obsidian release readiness: OBSIDIAN_PLUGIN_RELEASE_READINESS.md
