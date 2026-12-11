## [0.3.3] - 2026-12-12

### Added
- Add a dedicated live GitHub Stars Top 100 leaderboard for automated-video open-source repositories, covering AI text-to-video and image-to-video generation, video editing and rendering, video agents and workflows, digital humans, subtitles, voiceover, and FFmpeg automation.
- Show inferred category, Stars, Forks, primary language, license metadata, latest push date, archive status, description, and source link.
- Keep the Top 100 discovery list and direct GitHub project links available. In-Vault source import is temporarily disabled until a receive-time bounded download transport is supported and validated on Obsidian desktop and mobile.
- Cache successful ranking results in memory for up to ten minutes and support manual refresh.

### Safety hardening
- Disable in-Vault video source import and knowledge-base batch import until a receive-time bounded transport is supported and verified across Obsidian desktop and mobile. Discovery lists and original source links remain available.
- Enforce strict GitHub plugin release metadata preflight limits before binary requests: manifest 256 KiB, main.js 4 MiB, styles.css 1 MiB, and 5 MiB total. The verifier independently applies the same limits. These checks reduce exposure to oversized assets but do not claim a hard receive-time memory cap.

### Safety and ranking notes
- The ranking is a keyword-based GitHub repository search, ordered by Stars; category labels are inferred from repository names and descriptions. It is not a ranking of video quality, generation results, commercial usability, code quality, or security.
- Obsidian's documented `requestUrl` response is fully buffered before the plugin can inspect its bytes. Immutable commit pinning and metadata size checks do not impose a hard receive-time memory cap, so this version does not offer in-app source import.
- Users can still open the upstream GitHub repository and inspect its license, dependencies, releases, and files themselves. The ranking is not a security audit or endorsement.

## [0.3.2] - 2026-12-08
