# PackVote Data Processing

**Status:** architecture and project structure only.

This directory is the standalone data-processing project for PackVote. It will ingest,
validate, clean, deduplicate, normalize, and export real-world travel cost data for the
approved PackVote destinations. It does not train models and does not contain application
code.

## Relationship to `ml/`

- `data-processing/` produces validated, traceable datasets.
- `ml/` consumes approved processed datasets for modelling.
- Neither project imports the PackVote Next.js application, D1, Drizzle, or Cloudflare
  Worker code.
- No data-processing code should train or select ML models.

## Strict destination scope

Only these nine destinations are supported:

| # | Destination | State |
| --- | --- | --- |
| 1 | Srinagar | Jammu & Kashmir |
| 2 | Manali | Himachal Pradesh |
| 3 | Jaipur | Rajasthan |
| 4 | Rishikesh | Uttarakhand |
| 5 | Shillong | Meghalaya |
| 6 | Goa | Goa |
| 7 | Munnar | Kerala |
| 8 | Ooty | Tamil Nadu |
| 9 | Lonavala | Maharashtra |

The destination list must remain centrally configurable. Records for any other
destination must be rejected. No generic Indian tourism data may be introduced.

## Architecture

```text
data-processing/
├── common/
│   ├── config/
│   ├── ingestion/
│   ├── schemas/
│   ├── validation/
│   ├── cleaning/
│   ├── deduplication/
│   ├── storage/
│   └── export/
├── layers/
│   ├── transportation/
│   │   ├── bus/
│   │   ├── train/
│   │   └── cab/
│   ├── accommodation/
│   ├── food/
│   └── activities/
├── pipelines/
├── data/
│   ├── raw/
│   ├── processed/
│   └── rejected/
├── configs/
├── logs/
├── tests/
│   ├── common/
│   ├── transportation/
│   ├── accommodation/
│   ├── food/
│   └── activities/
├── .gitignore
└── README.md
```

## Module responsibilities

| Module | Responsibility |
| --- | --- |
| `common/config` | Central destination list, source configuration, paths, and settings. |
| `common/ingestion` | Source adapters for approved datasets, APIs, and official websites. |
| `common/schemas` | Canonical column definitions for accommodation, food, and activities. |
| `common/validation` | Required fields, destination scope, price, unit, source, and timestamp checks. |
| `common/cleaning` | Normalization of names, dates, currencies, categories, and units. |
| `common/deduplication` | Deterministic duplicate detection and near-duplicate review. |
| `common/storage` | Raw, processed, and rejected storage with manifests and safe writes. |
| `common/export` | Final CSV exports and destination coverage reports. |
| `layers/transportation` | Bus, train, and cab data handling as separate submodules. |
| `layers/accommodation` | Accommodation data handling. |
| `layers/food` | Food and menu data handling. |
| `layers/activities` | Activities and operator data handling. |
| `pipelines/` | Future orchestration for each collection and processing workflow. |
| `data/raw/` | Owner-supplied source data, preserved unmodified. |
| `data/processed/` | Validated, normalized, export-ready records. |
| `data/rejected/` | Rejected records with explicit rejection reasons. |
| `configs/` | Versioned, non-secret configuration files. |
| `logs/` | Run logs and collection summaries, without secrets or personal data. |

## Data rules

1. Every accepted record must belong to one of the nine approved destinations.
2. Every record must have a real source and a source URL or identifiable dataset
   reference.
3. Prices must be valid INR amounts with an unambiguous price basis.
4. Every record must have an observation date or source date.
5. Raw source files are immutable. Processed and rejected data are derived.
6. Rejected records must retain the rejection reason.
7. Never fabricate, synthesize, or AI-invent prices to reach a target count.
8. Never download, scrape, or bypass access controls without explicit approval and
   without respecting licensing, terms, robots directives, rate limits, and API rules.
9. Do not assume a source covers all nine destinations. Verify coverage first.
10. Report actual counts and coverage gaps; do not hide missing destinations.

## Boundaries

- No Next.js, Cloudflare, D1, or Drizzle changes.
- No ML training, model selection, or CatBoost work.
- No LangChain or multi-agent framework.
- No hardcoded credentials. API keys belong in environment variables.
- No automatically generated sample prices.
- No automatic merge into `main`.

## Current state

- No implementation code exists.
- No datasets have been supplied.
- No collection has started.
- No processed or rejected records exist.
- The next step is to define and inspect the owner-supplied datasets before building
  ingestion or processing code.
