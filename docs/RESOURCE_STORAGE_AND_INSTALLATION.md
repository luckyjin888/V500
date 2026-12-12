# V500 Resource Storage and Installation Architecture

## Status and scope

This document defines the storage and installation rules shared by V500 runtime forms. It is an architecture specification, not a claim that every setting or workflow is already implemented. Current adapter behavior and implementation gaps must be checked against source code, tests, and release notes.

The default resource-root folder name is **V500**. In the Obsidian adapter, its default location is the root of the currently active Vault: `<Vault>/V500/`.

## 1. Separate runtime installation from managed resources

V500 must keep host-managed executable files in the host's prescribed runtime location. The V500 resource root is for resource content, downloads that are not host-installed executables, metadata, and backups; it is not a replacement for the host's plugin directory.

### Obsidian plugin runtime location

An installed Obsidian community plugin must remain in the current Vault's configured Obsidian plugin directory:

```text
<Vault>/
└── .obsidian/
    └── plugins/
        ├── cross-platform-manager/   # V500's own Obsidian adapter
        ├── <plugin-id>/              # each installed community plugin
        └── ...
```

The actual path must respect Obsidian's configured `configDir`; do not hard-code `.obsidian` if the host configuration specifies another config directory. The plugin ID determines the plugin subdirectory.

Do not copy an installed plugin into `V500/Plugins/` as a second live installation. Do not relocate plugin runtime files to the user-selected resource-root path. Obsidian must remain responsible for discovering and loading plugins through its supported mechanism.

### V500 resource root

The default Obsidian resource-root layout is:

```text
<Vault>/
├── .obsidian/
│   └── plugins/
│       └── <plugin-id>/              # live plugin runtime files
└── V500/
    ├── Knowledge-Bases/
    │   ├── CAD/
    │   ├── Finance/
    │   ├── AI-LLM/
    │   └── General/
    ├── Other-Resources/
    │   ├── Open-Source/
    │   ├── AI-Models-Services/
    │   ├── Software-Tools/
    │   ├── Workflows-Agents/
    │   ├── Datasets/
    │   └── Templates/
    ├── Downloads/                    # downloaded non-plugin resource files
    ├── Backups/
    │   └── Plugins/                  # backups of allowlisted plugin runtime assets
    └── Metadata/                     # V500-owned indexes and resource metadata
```

The directory tree is a default organization, not a requirement to create every empty subdirectory at first launch. Create folders when a feature needs them, or after the user confirms initialization.

## 2. Plugin installation, staging, and backups

- Install a selected plugin only into the current Vault's Obsidian-configured `plugins/<plugin-id>/` directory.
- Use the existing verified install-plan, allowlisted staging, commit, and rollback workflow. Do not create a parallel installer.
- Validate source, release, manifest, plugin ID, minimum Obsidian version, SHA-256 digests, runtime platform evidence, path, and size limits before writing.
- Require explicit user confirmation before changing the Vault.
- Keep staging isolated from the live plugin directory. Existing adapter staging currently uses a manager-owned temporary directory beneath the configured Obsidian plugins area; do not describe that temporary staging area as a permanent V500 resource folder.
- Backups may be organized under `V500/Backups/Plugins/<plugin-id>/<transaction-or-version>/` when the storage-root feature is implemented. Preserve the existing backup/rollback guarantees during any migration.
- Only back up and restore files that the installer is authorized to manage. The current installer allowlist is `manifest.json`, `main.js`, and optional `styles.css`. Do not claim that arbitrary `data.json`, credentials, private settings, or unknown plugin files are backed up.
- Never enable, disable, or uninstall another plugin by silently editing Obsidian's enablement state. Use supported Obsidian controls and explicit user authorization.

## 3. Knowledge bases and other resources

Knowledge bases and ordinary downloadable resources belong under the configured V500 resource root, not in Obsidian's hidden plugin runtime directory.

- Knowledge bases: `Knowledge-Bases/<subcategory>/`.
- Other digital resources: `Other-Resources/<resource-type>/`.
- Non-plugin downloads may use `Downloads/` as a temporary or incoming area before the user chooses to import or organize them.
- Resource metadata and V500-owned indexes may use `Metadata/`.
- A resource that is an external website, hosted service, subscription, or independently installed application is not necessarily a file to install. Offer the appropriate open, subscribe, download, import, or external-install action based on its actual delivery format and license.
- Before importing a knowledge base, check source, license, file types, archive paths, size, available space, and conflicts with existing Vault files. Preview the target and obtain confirmation. Do not overwrite existing notes or files silently.
- Do not upload Vault note contents to V500 services.

## 4. User-configurable resource root

The Obsidian adapter defaults to:

- Folder name: `V500`.
- Relative path: `V500` from the active Vault root.

Users should be able to change both the display folder name and its location. For the Obsidian adapter, the first supported scope should be a location inside the current Vault, using a normalized Vault-relative path. This keeps behavior portable across desktop and mobile and avoids assuming arbitrary external filesystem access.

Store the resource-root setting in V500's own plugin settings/data, not inside the user-selected resource root; otherwise moving the root could make its own configuration undiscoverable. Resolve the current Vault path through supported Obsidian APIs and respect the configured Obsidian `configDir`.

A future desktop application may support user-authorized locations outside a Vault, with its own platform-specific permission and migration handling. Do not imply that this external-path capability exists in the Obsidian adapter.

## 5. Path safety and migration

Any user-selected or imported path must be validated before use:

- Normalize separators and reject absolute paths where a Vault-relative path is required.
- Reject empty, dot, dot-dot, traversal, null-byte, and invalid path components.
- Prevent escaping the current Vault and reject symlink-based redirection unless a separately reviewed, platform-safe implementation explicitly supports it.
- Check whether the destination exists, is a directory, has sufficient space, and contains conflicting files.
- Never overwrite or delete unrelated files.

When a user renames or relocates the resource root:

1. Show the current path, proposed path, estimated content/size, and conflicts.
2. Obtain explicit confirmation.
3. Copy or migrate using a recoverable operation; do not immediately delete the source.
4. Verify copied files and metadata.
5. Update V500's saved path only after verification succeeds.
6. Keep the original directory until the user separately chooses to remove it.

If migration fails, retain the original path and data and report any incomplete destination paths. A changed resource-root setting must never move or break the live Obsidian plugin directory.

## 6. Platform boundaries

- Obsidian desktop and mobile use the active Vault and supported Obsidian APIs; do not assume Node.js, Electron, or unrestricted filesystem access.
- The initial Obsidian implementation should support a Vault-relative resource root only after the relevant API behavior is tested on each target platform.
- iOS/iPadOS and Android may have different storage, permission, archive, and large-file constraints. Record device-specific test evidence before claiming support.
- The standalone V500 desktop application may offer broader directory selection only where the operating system grants the required access.

## 7. Implementation status and acceptance criteria

This specification does not mean the configurable resource root, knowledge-base importer, or resource batch-download flow is already shipped. Before release, implementation must:

1. Reuse the existing resource catalogue and plugin installation transaction.
2. Add a versioned setting for the Vault-relative resource-root path, defaulting to `V500`.
3. Add safe path validation and non-destructive initialization.
4. Add previewed, verified, recoverable rename/move behavior.
5. Route knowledge-base and other-resource imports to the configured root with conflict and license checks.
6. Keep live plugin installation in the Obsidian-configured plugin directory.
7. Preserve plugin verification, backup, rollback, and user-confirmation behavior.
8. Add tests for default path, custom path, path traversal, symlinks, conflicts, migration interruption, rollback, and current `configDir`.
9. Test actual Obsidian behavior on macOS, Windows, iOS, iPadOS, and Android separately before making platform claims.

The authoritative implementation status is the source code, automated tests, device evidence, and release-readiness documentation—not this design document alone.
