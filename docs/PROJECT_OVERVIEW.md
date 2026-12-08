# V500 — Vault 500

## Product identity

- Product name: **V500**
- English expansion: **Vault 500**
- Product type: cross-category digital resource discovery, evaluation, recommendation, comparison, and management platform.
- Primary repository: https://github.com/luckyjin888/V500
- Product authority: this repository is the single source of truth for product capabilities and direction.

V500 is an independent community project. It is not affiliated with, endorsed by, or an official product of Obsidian or S&P Dow Jones Indices.

## Product mission

Help people discover, understand, compare, evaluate, and manage useful digital resources across industries and tasks. V500 includes both open-source and commercial resources, and both free and paid offerings. Commercial status, popularity, stars, or price must not be treated as a quality score.

## Resource domains

1. **Plugins** — Obsidian, developer tools, browser extensions, and other host-specific extensions.
2. **Knowledge bases** — public knowledge collections, professional documentation, industry reference libraries, and curated learning resources. RAG platforms and knowledge-base builders are usually software/tools or open-source projects, linked to the knowledge bases they operate on.
3. **Open-source projects** — repositories and self-hostable projects from GitHub, GitLab, and other sources.
4. **AI models and services** — language, image, video, audio, and multimodal models, APIs, and hosted services.
5. **Software and tools** — desktop, mobile, and web software, including commercial products.
6. **Workflows and agents** — AI agents, automation workflows, reusable prompt/tool chains, and integration recipes.
7. **Datasets and data resources** — research, finance, statistics, machine-learning, and industry datasets.
8. **Templates and resource packs** — note templates, code starters, website scaffolds, design resources, and reusable packs.

Each type uses its own profile schema and evaluation criteria. Shared services may provide search, identity, source tracking, relationships, favorites, and recommendation infrastructure, but a plugin score must not be compared directly with a dataset score.

## Rankings and evaluation governance

V500 distinguishes:
- User ratings and reviews.
- V500 editorial or method-based evaluations.
- Maintenance signals such as releases and repository activity.
- Security findings, separating automated scans from human review.
- Recommendation and ranking rationale.

A ranking must disclose its source, method, time window, sample size, evidence quality, and confidence. Missing data is not a zero score. New or thinly reviewed resources must be marked as insufficiently evaluated. Sponsored placements must be disclosed and must not silently affect organic ranking.

The first Obsidian resource-hub catalogue is a curated starter list. Its editorial order is navigation, not a live leaderboard, community rating, or completed independent review. Local user ratings and notes in the Obsidian adapter remain private to the current Vault and are not uploaded or aggregated.

## Two runtime forms, one product

1. **Desktop application** — the standalone application, currently centered on the Python desktop manager.
2. **Obsidian runtime adapter** — the TypeScript adapter in `mobile-plugin/`, packaged for the Obsidian Community Directory.

These are two delivery forms of one product, not separate products with independent feature roadmaps. Keep shared models, catalogue data, and reusable business logic aligned. Keep platform-specific dependencies, build pipelines, and tests isolated where required.

## Architecture principles

The long-term architecture is organized around reusable layers:

1. Core — shared resource identity, business rules, and common data models.
2. Resource Catalogs — type-specific schemas and source connectors.
3. Reviews & Evaluation — user feedback, V500 assessments, evidence, and moderation.
4. Ranking & Recommendation — type, industry, task, and trend rankings with explainable methods.
5. Compatibility & Maintenance — version, platform, release, and maintenance evidence.
6. Security & Trust — risk signals, license checks, and audit records.
7. Resource Relationships — dependencies, alternatives, integrations, and upstream/downstream links.
8. User Library — private favorites, lists, notes, and usage state.
9. Adapters — runtime-specific integration.
10. Desktop/Application — standalone application entry points.

Do not reorganize the repository or perform broad rewrites merely to make the directory structure look cleaner. Inspect existing code and tests first, then migrate incrementally. Reuse existing plugin intelligence, compatibility, install transaction, template research, and shared catalogue code wherever appropriate.

## Obsidian adapter constraints

- Use supported Obsidian APIs; do not assume Node.js/Electron APIs are available on mobile.
- Do not assume an Obsidian plugin can manage other Vaults.
- Do not modify arbitrary third-party plugin settings or private configuration files.
- Only modify allowlisted files in the current Vault after clear user confirmation.
- Where the Obsidian API cannot provide a capability, document the limitation rather than pretending it is supported.
- Any new generic capability should be designed in V500's shared product/core layer first, then evaluated for adapter support.
- The Obsidian adapter may provide a useful subset of the platform; it does not have to reproduce every desktop capability.

## Privacy and security

- Do not upload Vault note contents.
- Do not collect API keys, cookies, passwords, or private configuration.
- Keep personal notes and local ratings private unless the user explicitly chooses to publish them through a future reviewed feature.
- Collect only the minimum data needed for a feature.
- Keep user reviews separate from automated security findings and maintenance signals.
- Document scoring, evidence, data sources, and moderation rules transparently.

## Development and release workflow

1. Inspect the current repository, history, and relevant pull requests.
2. Review existing shared capabilities before creating a new module.
3. Research sources, licenses, API constraints, and platform support.
4. Define implementation plan, data migration, tests, and acceptance criteria.
5. Work on a dedicated feature branch and pull request.
6. Run automated tests and required manual tests.
7. Complete security and platform compatibility review.
8. Merge and release only after required checks pass and the authorized release process is followed.

## Feature status

This document describes product identity and direction. Implemented features and release blockers must be tracked in code, tests, and the current release-readiness document. Never advertise roadmap items as shipped.


## Resource storage and installation boundaries

The authoritative storage and installation specification is [`RESOURCE_STORAGE_AND_INSTALLATION.md`](RESOURCE_STORAGE_AND_INSTALLATION.md). The default Obsidian resource root is `V500/` at the active Vault root, with a user-configurable Vault-relative path. Live Obsidian plugins remain under the Vault's Obsidian-configured `plugins/<plugin-id>/` directory; plugin backups are V500-managed resources. Knowledge bases and other downloadable resources belong under the V500 resource root. The resource root must never replace or contain a second live copy of installed plugins.

This is an architecture rule, not a claim that configurable paths, migration, or knowledge-base importing are already implemented. Check the implementation status and platform evidence before describing these capabilities as shipped.


## Unified product architecture and implementation control

V500 has exactly three user-facing top-level resource categories: **Plugins**, **Knowledge Bases**, and **Other Digital Resources**. Open-source projects, AI models/services, software/tools, workflows/agents, datasets and templates are subtypes within Other Digital Resources—not separate products. Search, recommendations, reviews, rankings, comparison, favorites, provenance, security and user-library capabilities are shared platform services.

Authoritative documents:
- [Unified platform architecture](V500_UNIFIED_PLATFORM_ARCHITECTURE.md)
- [Master implementation plan and requirement register](MASTER_IMPLEMENTATION_PLAN.md)
- [Platform compatibility and evidence policy](PLATFORM_COMPATIBILITY.md)
- [Security and privacy policy](SECURITY_AND_PRIVACY.md)
- [Ecosystem roadmap](V500_ECOSYSTEM_PLATFORM_ROADMAP.md)
- [Resource catalog contract](RESOURCE_CATALOG.md)
- [Resource storage and installation](RESOURCE_STORAGE_AND_INSTALLATION.md)

The master implementation plan is the actionable register. Update statuses only when source code, automated CI results or device evidence supports the change. An open PR is in development, not shipped; a configured workflow is not a passing CI result; CI is not a physical-device test.
