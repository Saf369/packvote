# PackVote ML Cost Prediction Engine

Standalone Python project for estimating **transport** and **accommodation** costs for
PackVote trips. It is intentionally independent of the PackVote Next.js/Cloudflare
application: nothing here is imported by the app, and this project does not connect to
D1, Drizzle, or the Worker.

## Status

**Stage 4 — preprocessing and feature engineering.**

- No models have been trained.
- No genuine transport or accommodation price observations have been collected.
- The tracked raw price CSVs are header-only schema templates.
- Nine destination metadata records are included.
- Reusable dataset validation and tests cover valid and invalid examples.
- Separate preprocessing pipelines exist for bus, train, cab, and accommodation.
- Group-aware splitting prevents related observations from leaking across train/test.
- The API exposes only a health endpoint and does not load a model.

## Purpose

The engine will eventually produce cost **estimates** for:

- `transport` — travel to/from and between destinations
- `accommodation` — stay costs by destination and trip length

Estimates are predictions, not confirmed booking prices. Observations such as live or
cached supplier prices must remain separate from model estimates. Synthetic data must be
labelled `SYNTHETIC / PIPELINE TEST ONLY` and must never be presented as production
accuracy evidence.

## Project structure

```text
ml/
├── README.md
├── requirements.txt
├── pyproject.toml
├── .gitignore
├── .env.example
├── docs/
│   ├── DATA_COLLECTION.md
│   └── FEATURES.md
├── datasets/
│   ├── raw/
│   │   ├── README.md
│   │   ├── destinations.csv
│   │   ├── transport_prices.csv
│   │   └── accommodation_prices.csv
│   ├── processed/
│   │   └── README.md
│   └── samples/
│       └── README.md
├── scripts/
│   ├── README.md
│   └── validate_datasets.py
├── src/
│   └── packvote_ml/
│       ├── __init__.py
│       ├── config.py
│       ├── data/
│       │   ├── __init__.py
│       │   ├── destinations.py
│       │   ├── schemas.py
│       │   └── validation.py
│       ├── features/
│       │   ├── __init__.py
│       │   ├── pipelines.py
│       │   ├── schema.py
│       │   ├── specs.py
│       │   └── splitting.py
│       ├── models/
│       ├── training/
│       ├── evaluation/
│       ├── prediction/
│       └── api/
├── artifacts/
│   ├── transport/
│   └── accommodation/
├── reports/
└── tests/
    ├── conftest.py
    ├── fixtures/synthetic/
    ├── test_accommodation_validation.py
    ├── test_destinations.py
    ├── test_features.py
    ├── test_pipelines.py
    ├── test_project_structure.py
    ├── test_raw_datasets.py
    ├── test_splitting.py
    └── test_transport_validation.py
```

## Datasets

### Destination metadata

`datasets/raw/destinations.csv` contains the nine supported destinations and their
states, coordinates, categories, and common travel seasons. It contains no prices.

### Price schema templates

`datasets/raw/transport_prices.csv` and
`datasets/raw/accommodation_prices.csv` define the required columns but contain **zero
rows**. They must stay header-only in Git.

Genuine observations belong in `datasets/raw/private/`, which is Git-ignored. Copy the
relevant template there before adding real data. See
[`docs/DATA_COLLECTION.md`](docs/DATA_COLLECTION.md) for the full collection procedure.

### Transport price units

- Bus: `per_person`
- Train: `per_person`
- Cab: `per_vehicle`

Never mix these units during training or evaluation.

### Synthetic fixtures

Synthetic rows exist only under `tests/fixtures/synthetic/` and are labelled:

```text
provider = TEST_FIXTURE
source = SYNTHETIC / PIPELINE TEST ONLY
```

They must never be copied into `datasets/raw/` or presented as real observations.

## Preprocessing

Stage 4 defines four scikit-learn `Pipeline` objects:

| Builder | Target unit |
| --- | --- |
| `build_transport_pipeline("bus")` | `per_person` |
| `build_transport_pipeline("train")` | `per_person` |
| `build_transport_pipeline("cab")` | `per_vehicle` |
| `build_accommodation_pipeline()` | `per_room_per_night` |

Each pipeline contains a schema validator and a `ColumnTransformer`:

- categorical features: most-frequent imputation, then one-hot encoding with
  `handle_unknown="ignore"`;
- numerical features: numeric coercion, median imputation, then standard scaling;
- `remainder="drop"` excludes identifiers, targets, and any other columns.

Preprocessing is fitted on training data only. `group_train_test_split` uses
`GroupShuffleSplit` and `assert_no_group_overlap` to keep related route/date or stay/date
observations in one split.

See [`docs/FEATURES.md`](docs/FEATURES.md) for feature lists, leakage rules, unknown
category behaviour, and insufficient-data limitations.

## Validation

Run the validator from `ml/`:

```bash
python scripts/validate_datasets.py datasets/raw
```

It checks:

- required columns and fields;
- the nine destination names and metadata consistency;
- duplicate observation IDs;
- positive prices and non-negative taxes;
- valid ISO dates and matching travel months;
- positive distance values;
- transport mode and price-basis consistency;
- accommodation counts and meal plans;
- INR number formatting;
- availability status;
- provider, source, and observation timestamps.

## Requirements

- Python 3.11 or newer
- A virtual environment inside `ml/` (`.venv/` is ignored by Git)

## Setup

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip install -e . --no-deps
```

`requirements.txt` contains the exact tested versions. `pyproject.toml` defines the
package and compatible dependency ranges for normal installation.

## Configuration

Copy `.env.example` to `.env` and adjust as needed. `.env` is ignored by Git.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PACKVOTE_ML_ENV` | `development` | Environment name |
| `PACKVOTE_ML_LOG_LEVEL` | `INFO` | Log level |
| `PACKVOTE_ML_RANDOM_SEED` | `42` | Reproducibility seed |
| `PACKVOTE_ML_DATASETS_DIR` | `datasets` | Dataset root, relative to `ml/` |
| `PACKVOTE_ML_ARTIFACTS_DIR` | `artifacts` | Model artifact root |
| `PACKVOTE_ML_REPORTS_DIR` | `reports` | Evaluation report root |
| `PACKVOTE_ML_API_HOST` | `127.0.0.1` | API bind host |
| `PACKVOTE_ML_API_PORT` | `8000` | API bind port |

Paths may be absolute or relative. Relative paths resolve from the `ml/` directory.

## Verify

```bash
cd ml
source .venv/bin/activate
python -c "import packvote_ml; print(packvote_ml.__version__)"
pytest
```

## Run the API shell

```bash
cd ml
source .venv/bin/activate
uvicorn packvote_ml.api.app:app --reload
```

Health check: `GET http://127.0.0.1:8000/health`

The health response reports `"model_loaded": false` because no model is loaded.

## Data policy

- Raw and processed private datasets are not committed.
- The tracked raw price files remain header-only.
- Only small, clearly labelled synthetic samples belong in test fixtures.
- Generated artifacts and reports are not committed.
- Synthetic data must never be presented as accuracy or production evidence.
- Model estimates must never be presented as confirmed booking prices.
- Live observations must not receive seasonal multipliers.

## Next stage

Stage 5 is not started. It will train and evaluate baseline models using the validated
preprocessing pipelines, once genuine observations are available or an explicitly
approved training dataset exists.
