# PackVote ML — Modular Cost Prediction Architecture

**Status:** architecture and project structure only.

This directory contains no implementation code, trained models, model artifacts,
dataset processing, or API. It defines the module boundaries for the PackVote cost
prediction system. Datasets will be supplied by the project owner and inspected before
any schema, preprocessing, or training work begins.

## Architecture

```text
ml/
├── common/
│   ├── data_validation/
│   ├── feature_engineering/
│   ├── evaluation/
│   ├── model_registry/
│   ├── schemas/
│   └── config/
├── layers/
│   ├── transportation/
│   │   ├── bus/
│   │   ├── train/
│   │   └── cab/
│   ├── accommodation/
│   ├── food/
│   └── activities/
├── cost_engine/
├── data/
│   ├── raw/
│   │   └── reference/
│   └── processed/
├── configs/
├── tests/
│   ├── transportation/
│   ├── accommodation/
│   ├── food/
│   ├── activities/
│   └── cost_engine/
└── README.md
```

## Module responsibilities

### Prediction layers

| Module | Responsibility |
| --- | --- |
| `layers/transportation/bus` | Bus fare prediction, kept independent from train and cab. |
| `layers/transportation/train` | Train fare prediction, kept independent from bus and cab. |
| `layers/transportation/cab` | Cab fare prediction, kept independent from bus and train. |
| `layers/accommodation` | Accommodation cost prediction as an independent layer. |
| `layers/food` | Food cost prediction as an independent layer. |
| `layers/activities` | Activities cost prediction as an independent layer. |

Bus and train fares are expected to be per-person. Cab fares are expected to be
per-vehicle. These units must never be mixed. The actual target definitions will be
confirmed only after the supplied datasets are inspected.

Every layer owns its own model lifecycle and evaluation. Layer-specific feature logic
stays inside the layer. Shared behaviour belongs in `common/`.

### Cost engine

`cost_engine/` will combine outputs from the prediction layers into a total trip
estimate. It must depend on public layer outputs, not layer internals. It does not own
model training, and it does not contain API endpoints.

### Common

| Module | Responsibility |
| --- | --- |
| `common/data_validation` | Dataset contracts, quality checks, duplicate and price validation. |
| `common/feature_engineering` | Reusable feature transformations and leakage prevention. |
| `common/evaluation` | Metrics, error analysis, reports, and model comparison. |
| `common/model_registry` | Versioned model metadata, artifacts, and traceability. |
| `common/schemas` | Shared, versioned data and prediction contracts. |
| `common/config` | Shared configuration and path handling. |

## Dependency rules

1. Prediction layers may depend on `common/`.
2. `common/` must not depend on any prediction layer.
3. `cost_engine/` may depend on public layer outputs and `common/`.
4. Prediction layers must not depend on `cost_engine/`.
5. No module may import from the PackVote Next.js application, D1, Drizzle, or
   Cloudflare Worker code.
6. Raw data is read-only. Derived data belongs only in `data/processed/`.

## Data protection

- Datasets are supplied by the project owner. Nothing is downloaded or scraped.
- No synthetic, mock, or fabricated training data will be created.
- Dataset columns, target units, and destination coverage are not assumed.
- Raw files are preserved unmodified. Derived files must be reproducible from them.
- Every dataset must be inspected and validated before any preprocessing or training.
- Missing destinations and underrepresented categories must be reported explicitly.
- If the data is insufficient for reliable training, the model remains experimental.

## Current state

- No implementation code exists.
- No models have been trained.
- No model artifacts exist.
- No datasets have been supplied yet.
- `data/raw/reference/destinations.csv` is preserved Stage 3 reference metadata. It is
  not training data and does not prove that all destinations are represented.
- `common/data_validation/DATA_COLLECTION.md` is preserved collection guidance.

## Model status vocabulary

| Status | Meaning |
| --- | --- |
| `experimental` | Insufficient evidence, incomplete coverage, or unstable results. |
| `validated` | Held-out evaluation is credible and documented. |
| `production_candidate` | Validated and ready for a separate production approval decision. |

No model may be marked `validated` or `production_candidate` without held-out evidence,
documented coverage, and explicit approval.

## Next step

Receive the user-supplied datasets, inspect them without modification, and report
observation counts, column mappings, quality issues, and coverage gaps before any
implementation or training begins.
