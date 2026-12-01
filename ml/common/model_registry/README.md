# Model Registry

Versioned storage and traceability for trained model artifacts.

## Responsibilities

- Store versioned Joblib model files.
- Store model metadata: model name, version, type, dataset version, feature-schema
  version, training date, sample counts, supported destinations, evaluation metrics, and
  production status.
- Store checksums or equivalent integrity information.
- Link every prediction to the model version and dataset version that produced it.
- Keep artifact loading and metadata validation consistent.

## Allowed statuses

- `experimental`
- `validated`
- `production_candidate`

No artifact may be registered as production-ready without held-out evidence and
explicit approval.

## Boundaries

- Does not train models.
- Does not evaluate models.
- Does not store fabricated metrics or placeholder production artifacts.
