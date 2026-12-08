# V500 Platform Compatibility and Evidence Policy

## 1. Purpose

This policy defines how V500 records platform support for the desktop application, V500 for Obsidian and each third-party resource listed in the catalog.

A platform claim must be backed by evidence. A successful CI build, manifest flag or upstream marketing statement is not equivalent to a physical-device test.

## 2. Target platform matrix

| Platform | Runtime target | Required evidence |
|---|---|---|
| macOS | V500 Desktop and Obsidian | Exact macOS version, architecture, app/Obsidian version, date and results |
| Windows | V500 Desktop and Obsidian | Exact Windows version, architecture, app/Obsidian version, date and results |
| iOS | Obsidian mobile adapter | iPhone model, iOS version, Obsidian version, date and results |
| iPadOS | Obsidian mobile adapter | iPad model, iPadOS version, Obsidian version, date and results |
| Android | Obsidian mobile adapter | Device model, Android version, Obsidian version, date and results |

The matrix applies separately to V500 itself and each third-party plugin/resource. V500 running on iOS does not prove every catalog plugin runs on iOS.

## 3. Evidence status vocabulary

- verified: tested on the named platform/device and version with repeatable evidence.
- declared_unverified: upstream author claims support, but V500 has not independently tested it.
- ci_verified: automated build/helper tests passed on a CI runner; not device certification.
- partial: only a subset of functions works or known limitations exist.
- unsupported: reliable evidence indicates the platform is not supported.
- unknown: no sufficient evidence.
- blocked: V500 intentionally prevents installation/action because evidence or safety requirements are insufficient.

Never convert declared_unverified or ci_verified to verified without device evidence.

## 4. Evidence record

For every platform-specific claim, record:
- Resource ID and exact version.
- Platform and device model.
- OS version and architecture.
- Host application and version.
- Test date and tester.
- Test procedure and result.
- Functions tested and not tested.
- Logs/screenshots or reproducible evidence location.
- Known issues and limitations.
- Whether evidence is upstream-declared, automated or manual.

Evidence requires re-check when a major host/OS/resource version changes, relevant dependencies change or a reproducible failure is reported.

## 5. Obsidian API and environment constraints

- Resolve active Vault and configured configDir through supported Obsidian APIs.
- Do not assume the plugin directory is always literally .obsidian/plugins.
- Do not assume plugins can manage another Vault.
- Do not assume Node.js or Electron APIs are available in mobile runtime.
- Do not assume mobile filesystem permissions match desktop.
- Treat file chooser, archive extraction, large-file operations, background work and network behavior as platform-specific until tested.
- Respect Obsidian's plugin lifecycle and Community Plugin distribution requirements.

## 6. CI versus device testing

CI may verify Python tests on Ubuntu/macOS/Windows, TypeScript type checks, Obsidian runtime API boundary checks, helper/policy tests, build/package generation and manifest/catalog/schema validation.

CI cannot prove a real iPhone/iPad/Android installation works, that a plugin works with every OS/Obsidian release, that permissions behave correctly on physical devices, or that very large knowledge-base imports fit real device storage constraints.

Manual smoke tests must use a disposable Vault. Do not test destructive operations in the user's primary Vault.

## 7. Release claims

Release notes and README must distinguish CI runner coverage, physical-device coverage, upstream-declared support, known partial support and unsupported/unknown status.

Do not claim all platforms supported from isDesktopOnly=false or desktop CI alone.
