# PackVote ML Cost Prediction Engine

Standalone Python project for estimating **transport** and **accommodation** costs for
PackVote trips. It is intentionally independent of the PackVote Next.js/Cloudflare
application: nothing here is imported by the app, and this project does not connect to
D1, Drizzle, or the Worker.

## Status

**Stage 2 — independent project setup only.**

- No models have been trained.
- No production or synthetic production datasets are included.
- No model artifacts exist yet.
- No service is deployed.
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
├── datasets/
│   ├── raw/               # private source data; ignored except its README
│   ├── processed/         # cleaned features; ignored except its README
│   └── samples/           # small, safe synthetic samples
├── scripts/               # one-off data and build scripts
├── src/
│   └── packvote_ml/
│       ├── __init__.py
│       ├── config.py
│       ├── data/
│       ├── features/
│       ├── models/
│       ├── training/
│       ├── evaluation/
│       ├── prediction/
│       └── api/
├── artifacts/
│   ├── transport/         # generated transport artifacts; ignored
│   └── accommodation/     # generated accommodation artifacts; ignored
├── reports/               # generated evaluation reports; ignored
└── tests/
```

Each data, artifact, report, and script directory contains a short README so the
required structure is preserved without empty placeholder files.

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

The health response reports `"model_loaded": false` because Stage 2 does not load a model.

## Data policy

- Raw and processed private datasets are not committed.
- Only small, clearly labelled synthetic samples belong in `datasets/samples/`.
- Generated artifacts and reports are not committed.
- Synthetic data must never be presented as accuracy or production evidence.
- Model estimates must never be presented as confirmed booking prices.
- Live observations must not receive seasonal multipliers.

## Next stage

Stage 3 is not started. It will define data contracts and schemas before any model
training begins.
