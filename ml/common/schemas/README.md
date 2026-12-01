# Schemas

Shared, versioned contracts used across the ML system.

## Expected contracts

- Dataset manifests and source metadata.
- Feature schemas and schema versions.
- Prediction request and response shapes.
- Model metadata and evaluation report shapes.
- Cost-engine layer outputs.

## Boundaries

- Contracts are defined only after the corresponding datasets are inspected.
- No dataset columns are assumed in advance.
- Schema changes must be versioned and must not silently break stored artifacts.
