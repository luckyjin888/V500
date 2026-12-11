## [0.3.3] - 2026-12-12

### Added
- Add a dedicated live GitHub Stars Top 100 leaderboard for automated-video open-source repositories, covering AI text-to-video and image-to-video generation, video editing and rendering, video agents and workflows, digital humans, subtitles, voiceover, and FFmpeg automation.
- Show inferred category, Stars, Forks, primary language, license metadata, latest push date, archive status, description, and source link.
- Add a user-confirmed, per-file source import into the active Vault at `V500/Resources/Automated-Video-Open-Source/<owner>/<repo>/`; only supported source, documentation, and configuration files are imported.
- Show the eligible file count, estimated download size, and oversized supported files that will be skipped before the user confirms the import.
- Cache successful ranking results in memory for up to ten minutes and support manual refresh.

### Safety and ranking notes
- The ranking is a keyword-based GitHub repository search, ordered by Stars; category labels are inferred from repository names and descriptions. It is not a ranking of video quality, generation results, commercial usability, code quality, or security.
- Source downloads use immutable Git blob identifiers and verify each Git SHA-1; files over 2 MB, imports over 50 MB, and repositories with more than 500 eligible files are not imported.
- Model weights, source media, video assets, and runtime dependencies are not downloaded by this source-file importer.
- Repository license metadata may be missing or unrecognized; users must inspect each repository's license and dependencies before reuse.
- Imports are serialized per destination, avoid case-insensitive collisions with V500 metadata, and clean up only files/directories created by the failed operation. No code is executed, no plugin is installed, and no other Vault or computer directory is accessed.

## [0.3.2] - 2026-12-08

### Added
- Add a dedicated live GitHub Stars Top 100 leaderboard for quantitative open-source repositories, using quantitative-finance, algorithmic-trading, trading-bot, backtesting, and portfolio-optimization search terms.
- Show each repository's Stars, Forks, primary language, license metadata, latest push date, archive status, description, and source link.
- Add a one-click, user-confirmed ZIP download into the active Vault at `V500/Resources/Quantitative-Open-Source/`; downloaded source archives are not executed or installed as Obsidian plugins.
- Cache successful ranking results in memory for up to ten minutes and support manual refresh.

### Safety and ranking notes
- The ranking is a keyword-based GitHub repository search, ordered by Stars; it is not a curated profitability ranking, code-quality score, security audit, or endorsement.
- Repository license metadata may be missing or unrecognized; users must inspect each repository's license and dependencies before reuse.