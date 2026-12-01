# Data

Authoritative and derived data for the ML system.

## Layout

- `raw/` — user-supplied datasets, preserved without modification.
- `raw/reference/` — preserved reference metadata, not training observations.
- `processed/` — derived, reproducible datasets created from approved raw data.

## Rules

- Datasets are supplied by the project owner.
- Never download, scrape, generate, or fabricate training data.
- Never modify a raw dataset in place.
- Do not assume filenames, columns, units, destinations, or categories.
- Inspect and validate every dataset before preprocessing or training.
- Report actual observation counts and coverage gaps.
- Raw datasets are Git-ignored by default to protect private or sensitive data.
