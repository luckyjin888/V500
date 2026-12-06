# V500 — Vault 500

**V500** is a cross-platform ecosystem manager for the Obsidian plugin community. It helps users discover, understand, evaluate, compare, install, configure, update, and maintain existing community plugins without rewriting them or changing their original behavior.

This repository is the single product source of truth. V500 has two coordinated runtime forms: a Python-based desktop application and an Obsidian TypeScript adapter in the mobile-plugin/ directory. They share product direction and reusable data/models while keeping platform-specific dependencies, builds, and tests separate.

**Current Obsidian adapter scope:** searchable curated plugin catalogue, evidence-based platform/risk labels, release inspection, SHA-256 and manifest verification, user-confirmed single-plugin installation with backups/rollback, and current-Vault desired-plugin policy management.

**Important:** V500 is an independent community project, not an official Obsidian product or endorsement. isDesktopOnly=false is not proof of mobile compatibility. The project owner reported completing V500 app smoke tests on Windows, macOS, iPhone/iOS, iPad/iPadOS, and Android on 2026-12-04. The report does not yet include device models, OS/Obsidian versions, test dates per device, or evidence links. This does not certify every third-party catalogue plugin; plugin-specific compatibility remains unverified until evidence is reviewed. Batch management, third-party plugin enable/disable/uninstall, arbitrary plugin settings backup, and the full ratings/reviews/intelligence feature set are not currently exposed by this adapter.

- Product architecture and scope: docs/PROJECT_OVERVIEW.md
- Obsidian runtime adapter: mobile-plugin/
- Release readiness and acceptance gates: docs/OBSIDIAN_PLUGIN_RELEASE_READINESS.md
- Community plugin manifest: manifest.json

## Using the V500 Obsidian adapter

After the Community Directory submission is approved and V500 is available in Obsidian:

1. Install and enable V500 from Settings → Community plugins.
2. Open the command palette and run "Open plugin compatibility catalogue".
3. Search the bundled catalogue, review each platform's evidence and risk notes, and inspect the selected plugin's latest stable GitHub Release.
4. Verify the downloaded release assets before requesting installation. Installation requires explicit confirmation, creates a backup, and changes only allowlisted runtime files.
5. Use the shared-plugin-policy commands to preview or manage the current Vault's desired-plugin list.

**Current release-candidate limitation:** all catalogue platform entries are still unverified, so the safety gate currently blocks third-party installation. Do not interpret isDesktopOnly=false or CI success as proof of device compatibility. Batch install, enable/disable/uninstall, and arbitrary third-party settings backup are not available in this adapter.

## 中文文档

A Chinese-language version of the project documentation is available in [README.zh-CN.md](README.zh-CN.md).
