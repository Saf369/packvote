# Cleaning and Normalization

Deterministic normalization of accepted records.

## Responsibilities

- Normalize destination names against the approved list.
- Normalize dates and timestamps.
- Normalize currency values to plain INR numbers.
- Normalize price-basis labels.
- Normalize category, cuisine, meal, and activity labels.
- Preserve the original source value where normalization changes a field.

## Rules

- Never modify raw files.
- Cleaning must be reproducible and documented.
- Do not invent missing values.
- Ambiguous values are rejected or flagged, not guessed.
