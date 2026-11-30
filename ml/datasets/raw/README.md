# Raw datasets

This directory contains the canonical raw dataset schemas.

## Tracked files

- `destinations.csv` — nine destination metadata records. No prices.
- `transport_prices.csv` — transport schema template, header only.
- `accommodation_prices.csv` — accommodation schema template, header only.

The tracked price templates must remain header-only in Git.

## Genuine observations

Store genuine observations under `datasets/raw/private/`, which is Git-ignored. Copy the
relevant template there before adding data. Do not commit private or commercially
sensitive observations.

See `docs/DATA_COLLECTION.md` for field-by-field collection guidance.

## Synthetic data

Do not place synthetic rows here. Synthetic test fixtures live only under
`tests/fixtures/synthetic/` and must be labelled
`SYNTHETIC / PIPELINE TEST ONLY`.

## Validation

From the `ml/` directory:

```bash
python scripts/validate_datasets.py datasets/raw
```
