# V500 Obsidian Device Smoke Test

Test each supported runtime separately in a disposable Vault. Never use the primary Vault for installation, restore, or destructive testing.

## Test package

- Release candidate: V500 0.4.0
- Root distribution files: `main.js`, `manifest.json`, `styles.css`
- Minimum Obsidian version: 1.13.2

## Record before testing

- Device model:
- OS name and exact version:
- Architecture:
- Obsidian version:
- V500 version:
- Date and tester:
- Installation source and package checksum, if available:

## Core user-interface checks

- [ ] Install and enable V500 in the disposable Vault; confirm Obsidian starts without plugin errors.
- [ ] Open V500 from the ribbon and command palette.
- [ ] Confirm the Binance referral banner remains prominent and separate from the resource catalogue.
- [ ] Confirm the displayed default invitation code is SP500; verify the registration and Binance official verification links.
- [ ] Check dashboard counts, category navigation, search, industry filter, sort, plugin inventory filter, and personal-status filter.
- [ ] Search by name, task, license, price, maintenance status, and evidence text.
- [ ] Add/remove favorites; set and clear personal usage status; set/clear a rating; add/edit/delete a private note.
- [ ] Copy personal resource JSON and verify that it contains only the documented local resource preferences and referral code. Treat the clipboard content as private.
- [ ] Compare up to four resources; confirm the top comparison control updates correctly and removing items works.
- [ ] Resize the workspace and test narrow/mobile layouts, keyboard focus, and readable labels.

## Plugin management safety checks

- [ ] Review the current-Vault inventory consent explanation before granting access.
- [ ] Confirm inventory reads only plugin folder names and manifest metadata plus the enabled-ID list; it does not read note bodies, plugin data.json, credentials, or other Vaults.
- [ ] Confirm unknown or unverified platform evidence blocks installation.
- [ ] On a disposable Vault, test a verified fixture only; confirm source, stable release, SHA-256, manifest, path, backup, staged write, read-back, and rollback behavior.
- [ ] Confirm batch installation processes items sequentially and reports per-item outcomes.
- [ ] Confirm plugin enablement state and private settings are not changed automatically.
- [ ] Test corrupt downloads, digest mismatch, malformed manifest, path traversal, interrupted writes, backup failure, and rollback failure using test fixtures.

## Expected safety behavior

- CI success is not a physical-device certification.
- Upstream claims and `isDesktopOnly=false` are not independent compatibility evidence.
- A third-party plugin must not be marked `verified` without a recorded test for the exact platform and relevant version.
- Unknown compatibility should remain blocked rather than being bypassed.
- Installation may modify only the documented allowlisted runtime files; preserve plugin-private settings and unrelated Vault data.
- The referral banner is a promotional link, not an endorsement or guarantee. Users should independently verify the destination.

## Results

Record exact device, OS, Obsidian and V500 versions, date, steps, screenshots/log references, pass/fail, limitations, and tester. Keep separate rows for macOS, Windows, iOS, iPadOS, and Android. Do not infer one platform's result from another platform's test.
