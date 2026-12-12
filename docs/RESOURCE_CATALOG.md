# V500 Resource Catalogue — 0.2.2

## Resource domains

The starter catalogue uses separate type values and evaluation criteria for:
- Plugins (reused from `shared/plugin-catalog.json`)
- General knowledge bases
- Dedicated Obsidian knowledge bases and Vaults (with subcategories)
- Open-source projects
- AI models and services
- Software tools
- Workflows and agents
- Datasets
- Templates and resource packs

Industry filters are derived from each record's `industries` values. The initial records include video production, CAD/engineering, finance/quantitative research, AI, knowledge management, design, and education.

## Resource record contract

The shared JSON schema is `shared/resource-catalog.schema.json`. The catalogue is `shared/resource-catalog.json`.

Important fields:
- `id`: stable, lowercase resource identifier.
- `type`: resource-specific category.
- `official_url` and `source_url`: absolute HTTPS destinations.
- `license` and optional `license_url`: license statement and evidence link.
- `pricing`: explicit known pricing model or `unknown`.
- `catalogued_at`: when the record was added to this starter catalogue.
- `last_verified`: null until a person or automated source has actually checked the relevant metadata.
- `evidence_status`: what has and has not been reviewed.
- `editorial_rank`: per-type starter ordering only; it is not a measured quality score.

## Obsidian knowledge bases

Obsidian Vaults are a dedicated top-level resource type, not mixed into generic software projects. Each record may declare a subcategory such as general Vault templates, academic research, AI/LLM knowledge bases, technical knowledge bases, official help, or Vault discovery indexes. The initial records are discovery examples, not a claim that every Vault has been independently reviewed.

## GitHub community metrics

Resources with a GitHub repository may include a dated metadata snapshot and an on-demand refresh in the Obsidian adapter. Displayed fields include Stars, Forks, open Issues/PRs (GitHub's open_issues_count includes pull requests), watchers, repository creation/update/push timestamps, detected license, archive status, latest Release, and summed Release asset downloads from up to the latest 100 Releases. Metrics are community interest/activity signals only; they are not quality scores, actual user counts, installs, or endorsements. The Obsidian adapter refreshes public metadata only after a user action and stores the snapshot in V500's own local plugin data. GitHub unauthenticated rate limits may apply.

## Ranking and evaluation

The 0.2.0 starter ordering is editorial navigation, not a live leaderboard, popularity ranking, public vote, or completed independent review. Different resource types use different assessment criteria. A record remains pending evaluation until evidence is collected and a review is completed.

V500 distinguishes user ratings, editorial evaluations, maintenance signals, and security findings. Local ratings in the Obsidian adapter are stored in V500's own plugin data and are not sent to V500 servers or aggregated. Obsidian Sync may synchronize plugin data if the user enables settings sync.

## License classification

Do not label source-available or fair-code software as OSI open source when its license restricts fields of use. For example, n8n is listed under workflows/agents, not open-source projects, because its Sustainable Use License is a fair-code/source-available license with commercial restrictions. See the [official n8n community license documentation](https://github.com/n8n-io/n8n-docs/blob/main/docs/n8n-community-license/README.md).

## Validation

Run:

```sh
python tools/validate_resource_catalog.py
python -m unittest tests.test_resource_catalog -v
```

The validator checks IDs, duplicate records, resource types, HTTPS URLs (including malformed ports), date fields, and license evidence URLs. CI also runs the repository-wide test suite and Obsidian adapter checks.

## Future work

The starter catalogue does not provide public user accounts, cross-user reviews, global ranking aggregation, hosted recommendations, continuous source ingestion, or moderation. These require shared V500 services, hosting, privacy/security design, and operational governance. Do not advertise them as implemented by this adapter.


## Resource storage and acquisition

Resource discovery and resource storage are separate concerns. The V500 resource-root and installation rules are defined in [`RESOURCE_STORAGE_AND_INSTALLATION.md`](RESOURCE_STORAGE_AND_INSTALLATION.md).

- Plugin runtime files remain in the host's required plugin directory; V500 manages their catalogue, verified installation workflow, and authorized backups.
- Knowledge-base files and ordinary downloadable resources use the configured V500 resource root.
- External services, websites, and independently installed applications use the appropriate open, subscribe, download, import, or external-install action rather than a generic file-install action.
- A resource record's availability or catalogue presence does not imply that it can be installed into the current Vault.


## Top-level taxonomy

The user-facing V500 taxonomy has three top-level categories:

1. **Plugins** — host-loaded extensions, including Obsidian, editor/IDE, browser and desktop plugins.
2. **Knowledge Bases** — curated professional knowledge collections, documentation sets, Vaults and reference libraries.
3. **Other Digital Resources** — open-source projects, AI models/services, software/tools, workflows/agents, datasets, templates and resource packs.

Existing machine-readable type values may remain more granular for backward compatibility. They are subtypes under these three product categories; do not interpret each subtype as an independent product or additional top-level category. The resource envelope and type-specific profile rules are documented in [the unified platform architecture](V500_UNIFIED_PLATFORM_ARCHITECTURE.md).

Shared services (search, source provenance, reviews, evaluation, recommendation, ranking, comparison, favorites and relationships) apply across categories. Type-specific schemas and evaluation criteria remain separate.

## GitHub global Stars top 100

The Obsidian resource hub provides an on-demand global leaderboard of the top 100 public GitHub repositories, sorted by GitHub Search API Star count in descending order. The list is fetched from GitHub rather than hard-coded into the V500 catalogue and is cached in memory for up to 10 minutes.

The leaderboard displays repository name, description, Stars, Forks, primary language, license metadata, last push date, and archived status. It includes archived repositories and does not assume every repository is OSI-approved open source. Stars measure community attention only; they do not establish quality, security, maintenance, or endorsement. License metadata is informational and must be checked at the project level.

GitHub Search API availability and unauthenticated rate limits apply. Failed or incomplete responses are shown as errors; V500 does not silently substitute an incomplete list.
