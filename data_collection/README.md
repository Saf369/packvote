# PackVote Data Collection

**Status:** Stage 1 — branch, structure, destination configuration, canonical
schemas, validation contracts, CSV export, and tests. No collection has started.

This project collects, extracts, validates, normalizes, and exports real-world
travel cost data for PackVote. It is deliberately separate from the Next.js
application and from the `ml/` modelling project.

## Scope: nine destinations only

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

`config/destinations.py` is the single source of truth. Matching is
case-insensitive and accepts the lowercase slug, but any value outside this list
is rejected. There is no generic Indian tourism mode.

## Structure

```text
data_collection/
├── config/
│   ├── destinations.py      # the nine approved destinations
│   ├── settings.py          # paths, targets, timeouts, currency
│   └── sources.py           # approved source categories and access rules
├── schemas/
│   ├── common.py            # shared fields and price-basis labels
│   ├── accommodation.py     # canonical accommodation fields
│   ├── food.py              # canonical food fields
│   └── activities.py        # canonical activities fields
├── api_clients/
│   ├── base_client.py       # client contract, credential lookup
│   ├── restaurant_client.py # Stage 3 placeholder
│   └── accommodation_client.py
├── scrapers/
│   ├── accommodation/scraper.py
│   ├── food/scraper.py
│   └── activities/scraper.py
├── extractors/
│   ├── accommodation_extractor.py
│   ├── food_extractor.py
│   └── activities_extractor.py
├── validators/
│   ├── common_validator.py
│   ├── accommodation_validator.py
│   ├── food_validator.py
│   └── activities_validator.py
├── processors/
│   ├── accommodation_processor.py
│   ├── food_processor.py
│   └── activities_processor.py
├── storage/
│   ├── csv_exporter.py      # layer CSVs, summary, coverage
│   └── raw_storage.py       # immutable raw payloads
├── datasets/
│   ├── raw/                 # source payloads, Git-ignored
│   ├── processed/           # validated exports, Git-ignored
│   └── rejected/            # rejected records with reasons, Git-ignored
├── logs/                    # run logs, Git-ignored
├── tests/
│   ├── test_destinations.py
│   ├── test_validators.py
│   └── test_csv_exporter.py
├── requirements.txt
└── README.md
```

`schemas/` is the Stage 2 addition that holds the three canonical contracts.

## Collection layers

### Accommodation

Property name, destination, accommodation category, room type, guest capacity,
check-in and check-out dates, nights, price in INR, price basis
(`per_room_per_night` or `total_booking`), meal plan, taxes included or
excluded, availability, source name and URL, observation timestamp.

### Food

Restaurant name, destination, restaurant category, cuisine, meal type, dish or
meal name, price in INR, price basis (`per_item`, `per_serving`, or `per_meal`),
serving description, source name and URL, observation timestamp.

### Activities

Activity name, destination, activity category, duration, season or month, price
in INR, price basis (`per_person` or `per_group`), included items, operator or
venue, source name and URL, observation timestamp.

## Data sources

Approved source categories are registered in `config/sources.py`:

- Kaggle datasets
- Hugging Face datasets
- Public APIs
- Official hotel and accommodation websites
- Restaurant websites and published menus
- Official attraction and activity operator websites

Structured APIs and downloadable datasets are preferred. A concrete source may
only be added after its licence, terms of service, robots directives, rate
limits, and destination coverage have been verified. Do not assume any source
covers all nine destinations.

Credentials are read from environment variables only:

| Variable | Purpose |
| --- | --- |
| `KAGGLE_USERNAME`, `KAGGLE_KEY` | Kaggle dataset access |
| `HUGGINGFACE_API_TOKEN` | Hugging Face dataset access |
| `PACKVOTE_SOURCE_API_KEY` | Generic approved public API |
| `PACKVOTE_REQUEST_TIMEOUT_SECONDS` | HTTP timeout, default `30` |
| `PACKVOTE_RATE_LIMIT_SECONDS` | Minimum delay between requests, default `2` |
| `PACKVOTE_COLLECTOR_USER_AGENT` | Identifying user agent |

Never commit credentials, cookies, tokens, or private data.

## Data quality rules

Every accepted record must:

1. Belong to one of the nine approved destinations.
2. Have a real, named source and a source URL or identifiable dataset reference.
3. Have a valid positive INR price.
4. Have an unambiguous price basis allowed for its layer.
5. Have an observation date or source date.
6. Pass the layer's validation rules.

Reject records with missing or invalid prices, duplicate observations,
unverified destination matches, ambiguous price units, synthetic or AI-invented
prices, and out-of-scope destinations. Rejected records are kept in
`datasets/rejected/` with an explicit reason and are never re-exported as
accepted data.

Never fabricate data to reach a target record count.

## CSV outputs

`storage/csv_exporter.py` writes:

- `accommodation.csv`
- `food.csv`
- `activities.csv`
- `collection_summary.csv`
- `destination_coverage.csv`

Layer files use the canonical schemas and plain INR values. The coverage report
always contains all nine destinations, including zero counts. The exporter
refuses to write a record with an unapproved destination, so coverage cannot be
inflated by out-of-scope data.

## Collection targets

| Layer | Per destination | Total |
| --- | --- | --- |
| Accommodation | 200 | 1,800 |
| Food | 200 | 1,800 |
| Activities | 100 | 900 |

These are initial targets, not guaranteed availability. Report actual counts and
coverage gaps honestly.

## Implementation stages

1. **Stage 1 (this branch):** structure, destinations, schemas, validation,
   CSV export, tests, documentation.
2. **Stage 2:** destination, source, and shared schema configuration.
3. **Stage 3:** API clients and source adapters.
4. **Stage 4:** the three collection workflows.
5. **Stage 5:** extraction, validation, deduplication, and normalization.
6. **Stage 6:** CSV export and destination coverage reporting.
7. **Stage 7:** tests and documentation.

Test the pipeline on a small approved sample before any large collection run.

## Running the tests

From the repository root:

```bash
python3 -m unittest discover -s data_collection/tests -t . -v
```

The Stage 1 tests use only the Python standard library. `pytest` also collects
them if it is installed.

## Boundaries

- No Next.js, Cloudflare, D1, or Drizzle changes.
- No ML training, model selection, or CatBoost work.
- No LangChain or multi-agent framework.
- No fake sample prices or synthetic records.
- No bypassing authentication, paywalls, CAPTCHAs, or access restrictions.
- No automatic merge into `main`.

## Current state

- Destination configuration, schemas, validators, and CSV export are implemented.
- API clients, scrapers, extractors, and processors are documented placeholders
  and raise `NotImplementedError`.
- No datasets exist, no collection has run, and no records have been exported.
