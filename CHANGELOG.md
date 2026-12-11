## [0.3.3] - 2026-12-12

### Added
- Add a dedicated live GitHub Stars Top 100 leaderboard for automated-video open-source repositories, covering AI text-to-video and image-to-video generation, video editing and rendering, video agents and workflows, digital humans, subtitles, voiceover, and FFmpeg automation.
- Show inferred category, Stars, Forks, primary language, license metadata, latest push date, archive status, description, and source link.
- Add a user-confirmed, per-file source import into the active Vault at `V500/Resources/Automated-Video-Open-Source/<owner>/<repo>/`; only supported source, documentation, and configuration files are imported.
- Show the eligible file count, estimated download size, and oversized supported files that will be skipped before the user confirms the import.
- Cache successful ranking results in memory for up to ten minutes and support manual refresh.

### Safety and ranking notes
- The ranking is a keyword-based GitHub repository search, ordered by Stars; category labels are inferred from repository names and descriptions. It is not a ranking of video quality, generation results, commercial usability, code quality, or security.
- Source downloads pin every raw-file request to one immutable Git commit and verify each Git blob SHA-1. Raw files are read through the Fetch readable stream and the per-file byte cap is enforced while receiving chunks; environments without readable-stream support fail closed rather than falling back to a fully buffered `requestUrl` response. Files up to 2 MB are included by default, and the user may opt in to supported source/document files up to 20 MB each. The 50 MB total and 500-file limits remain enforced.
- Model weights, source media, video assets, and runtime dependencies are not downloaded by this source-file importer.
- Repository license metadata may be missing or unrecognized; users must inspect each repository's license and dependencies before reuse.
- Vault source imports are serialized globally, avoid case-insensitive collisions with V500 metadata, and clean up only files/directories created by the failed operation. No code is executed, no plugin is installed, and no other Vault or computer directory is accessed.

## [0.3.2] - 2026-12-08
