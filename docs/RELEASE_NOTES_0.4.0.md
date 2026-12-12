# V500 0.4.0 — Release Notes

## Resource workspace improvements

- Added a personal usage-status filter for resources: want to try, using, and retired.
- Expanded search to include license, pricing, maintenance state, evidence notes, and editorial rationale.
- Added clipboard JSON export for local favorites, personal status, ratings, notes, and referral code. Export remains user-initiated and is not uploaded.
- Dashboard now surfaces the count of resources marked as currently in use.
- Fixed the comparison toolbar so its count updates the correct control instead of changing the first button in the view.

## Preserved behavior

- The Binance referral banner remains prominent and separate from the resource catalogue. Default code: SP500.
- Plugin installation remains gated by platform evidence, release integrity checks, explicit confirmation, backup, and rollback safeguards.
- Batch installation remains sequential and does not automatically enable plugins.
- Knowledge-base bulk import remains disabled until a bounded-memory and conflict-safe implementation is available.

## Verification boundaries

Automated CI and release build checks do not replace physical testing on macOS, Windows, iOS, iPadOS, or Android. See `docs/OBSIDIAN_DEVICE_SMOKE_TEST.md`.
