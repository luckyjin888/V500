# V500 0.4.1 — Release Notes

## Independent website entry

- Added a clearly visible **独立网站入口** button to the top action bar of the Obsidian resource hub.
- Opens the user-designated independent website in the system browser:
  http://jars.152.32.221.43.nip.io/
- Uses a new browser window with `noopener,noreferrer`.
- V500 only provides the link. Website accounts, user management, and backend services remain independent and are not embedded in the plugin.
- The supplied endpoint currently uses HTTP. Do not enter passwords, payment information, or sensitive data until HTTPS is enabled and verified.

## Preserved behavior

- The prominent Binance referral banner, editable invitation code (default SP500), registration link, official verification link, and copy-code action remain in place.
- No remote website scripts, login integration, tracking code, or additional runtime dependency was introduced.
- Existing V500 resource management and personal data remain local to the Vault as before.

## Verification boundaries

Automated CI and release packaging do not replace physical installation tests on macOS, Windows, iOS, iPadOS, and Android. The independent website's HTTPS configuration and security have not been audited by this release.
