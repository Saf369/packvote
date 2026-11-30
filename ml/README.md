# PackVote ML Cost Prediction Engine

Standalone Python project for estimating **transport** and **accommodation** costs for
PackVote trips. It is intentionally independent of the Next.js/Cloudflare application:
nothing here is imported by the web app, and no application, D1, Drizzle or Cloudflare
files are modified by this project.

## Status

**Stage 2 — project setup only.**

- No models have been trained.
- No datasets have been collected.
- No artifacts exist yet.
- No service is deployed.
- The API currently exposes only a health endpoint and does not load a model.

## Scope

The engine will eventually produce cost **estimates** for:

- `transport` — travel to/from and between destinations
- `accommodation` — stay costs by destination and trip length

Estimates are predictions, not confirmed booking prices. Observations (live or cached
supplier prices) must remain separate from model estimates, and synthetic data must be
labelled `SYNTHETIC / PIPELINE TEST ONLY`.

## Layout

```text
ml/
├── README.md
├── requirements.txt
├── pyproject.toml
├── .env.example
├── .gitignore
├── datasets/
│   ├── raw/          # immutable source data (not committed)
│   ├── processed/    # cleaned/feature data (not committed)
│   └── samples/      # small synthetic samples safe to commit
├── scripts/          # one-off data/build scripts
├── src/
│   └── packvote_ml/
│       ├── config.py
│       ├── data/
│       ├── features/
│       ├── models/
│       ├── training/
│       ├── evaluation/
│       ├── prediction/
│       └── api/
├── artifacts/
│   ├── transport/    # trained transport artifacts (not committed)
│   └── accommodation/ # trained accommodation artifacts (not committed)
├── reports/          # evaluation reports (not committed)
└── tests/
```

## Requirements

- Python 3.11+
- A virtual environment (`.venv/` inside `ml/` is ignored by Git)

## Setup

```bash
cd ml
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip install -e . --no-deps
```

## Configuration

Copy `.env.example` to `.env` and adjust as needed. `.env` is ignored by Git.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PACKVOTE_ML_ENV` | `development` | Environment name |
| `PACKVOTE_ML_LOG_LEVEL` | `INFO` | Log level |
| `PACKVOTE_ML_RANDOM_SEED` | `42` | Reproducibility seed |
| `PACKVOTE_ML_DATASETS_DIR` | `datasets` | Dataset root (relative to `ml/`) |
| `PACKVOTE_ML_ARTIFACTS_DIR` | `artifacts` | Model artifact root |
| `PACKVOTE_ML_REPORTS_DIR` | `reports` | Evaluation report root |
| `PACKVOTE_ML_API_HOST` | `127.0.0.1` | API bind host |
| `PACKVOTE_ML_API_PORT` | `8000` | API bind port |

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

## Data policy

- Raw and processed datasets are not committed.
- Only small, clearly labelled synthetic samples belong in `datasets/samples/`.
- Synthetic data must never be presented as accuracy or production evidence.
- Model estimates must never be presented as confirmed booking prices.
- Live observations must not receive seasonal multipliers.

## Next stage

Stage 3 is not started. It will define schemas and data contracts before any model
training occurs.
