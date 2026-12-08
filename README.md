# V500 — Vault 500

**V500** is a digital resource discovery, evaluation, recommendation, comparison, and management platform. Its resource domains include plugins, knowledge bases, open-source projects, AI models and services, software tools, workflows and agents, datasets, and templates/resources, including a dedicated Obsidian Vault and knowledge-base category with GitHub community metrics.

This repository is the single product source of truth. V500 has two coordinated runtime forms: a Python-based desktop manager and an Obsidian TypeScript adapter in `mobile-plugin/`. They share product direction and reusable data/models while keeping platform-specific dependencies, builds, and tests separate. Obsidian is an adapter/runtime form of V500, not a separate product.

**Current Obsidian adapter scope:** V500 resource discovery hub with a starter cross-category catalogue, category and industry filters, curated editorial ordering, side-by-side comparison of up to four resources, type-specific evaluation criteria, local favorites/status/ratings/notes; plus the existing plugin catalogue, evidence-based platform/risk labels, release inspection, SHA-256 and manifest verification, user-confirmed single-plugin installation with backups/rollback, and current-Vault desired-plugin policy management.

**Ranking and review transparency:** the initial cross-category catalogue is a curated starter set, not a live popularity ranking or independently verified quality ranking. Local ratings and notes are stored in this Vault's V500 plugin data. V500 does not send them to its own servers or count them in public rankings; Obsidian Sync may synchronize plugin data if the user enables settings sync. Global accounts, public reviews, public ranking aggregation, and a hosted recommendation backend are not part of this adapter release.

**Important:** V500 is an independent community project, not an official Obsidian product or endorsement. `isDesktopOnly=false` is not proof of mobile compatibility. The project owner's earlier cross-device smoke-test report did not include device models, OS/Obsidian versions, per-device test dates, or evidence links; it does not certify every third-party catalogue plugin. Plugin-specific compatibility remains unverified until evidence is reviewed. Batch plugin installation, third-party plugin enable/disable/uninstall, arbitrary plugin settings backup, and global public reviews are not currently exposed by this adapter.

- Product architecture and roadmap: `docs/PROJECT_OVERVIEW.md` and `docs/V500_ECOSYSTEM_PLATFORM_ROADMAP.md`
- Obsidian runtime adapter: `mobile-plugin/`
- Resource catalogue, schema, and ranking governance: `shared/resource-catalog.json`, `shared/resource-catalog.schema.json`, `docs/RESOURCE_CATALOG.md`
- Release readiness and acceptance gates: `docs/OBSIDIAN_PLUGIN_RELEASE_READINESS.md`
- Community plugin manifest: `manifest.json`

## Using the V500 Obsidian adapter

After installing and enabling V500 from Settings → Community plugins:

1. Click the **blocks icon** in Obsidian's left ribbon to open the V500 resource hub.
2. Browse the cross-category curated starter list or filter by plugins, knowledge bases, open-source projects, AI models, software tools, workflows, datasets, and templates; use the industry selector for video production, CAD/engineering, finance, research, design, and other available industries.
3. Use each resource's official/source links. Unknown pricing, license, and maintenance fields are intentionally not guessed.
4. Compare up to four resources side by side, then save personal favorites, usage status, a 1–5 personal rating, and private notes. Open **我的资源库** to review your saved favorites. These remain in this Vault's V500 plugin data.
5. Open any plugin from the unified resource hub to review compatibility and start its individual safe-install workflow.

The resource hub is the single user-facing entry point for plugins, knowledge bases, and other resources. Individual plugin installation is available directly from each plugin resource card; batch installation is not yet implemented. The resource hub's first curated order is editorial navigation only. It must not be presented as a real-time leaderboard or a measured quality score. Resource-level review, pricing, license, and maintenance evidence must be completed before making stronger claims.

**Current plugin safety limitation:** catalogue entries without verified platform evidence remain blocked from installation. Do not interpret `isDesktopOnly=false` or CI success as proof of device compatibility. Batch install, enable/disable/uninstall, and arbitrary third-party settings backup are not available in this adapter.

## Chinese documentation

A Chinese-language version of the project documentation is available in [README.zh-CN.md](README.zh-CN.md).


- Resource storage and installation boundaries: `docs/RESOURCE_STORAGE_AND_INSTALLATION.md` (default `V500/` resource root; host-managed plugin runtime directories remain separate)


## Unified product architecture

V500 has exactly three top-level resource categories: **Plugins**, **Knowledge Bases**, and **Other Digital Resources**. Open-source projects, AI models/services, software/tools, workflows/agents, datasets, and templates are subtypes of Other Digital Resources—not separate products. Search, evaluation, recommendations, rankings, comparison, favorites, provenance, security, and the personal library are shared V500 platform services.

Read the [unified platform architecture](docs/V500_UNIFIED_PLATFORM_ARCHITECTURE.md), [master implementation plan](docs/MASTER_IMPLEMENTATION_PLAN.md), [platform compatibility policy](docs/PLATFORM_COMPATIBILITY.md), and [security and privacy policy](docs/SECURITY_AND_PRIVACY.md). These documents define intended architecture and tracked work; they do not claim all roadmap features are shipped.
