# Synthetic test fixtures

**SYNTHETIC / PIPELINE TEST ONLY**

The CSV files in this directory are synthetic records created only to exercise schema
validation and pipeline code. They are not genuine observations, do not represent real
provider prices, and must never be used to claim model accuracy or production
performance.

Every row uses:

- `provider` = `TEST_FIXTURE`
- `source` = `SYNTHETIC / PIPELINE TEST ONLY`

These files must stay under `tests/fixtures/` and must never be copied into
`datasets/raw/`.
