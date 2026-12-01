# Validation

Reusable validation for accepted and rejected records.

## Checks

- Destination belongs to the approved nine.
- Required fields are present.
- Price is a valid positive INR amount.
- Price basis is explicit and appropriate for the layer.
- Source name and source URL/dataset reference are present.
- Observation date or source date is valid.
- Dates, durations, guest counts, and room counts are valid where applicable.
- Duplicate observations are detected before acceptance.

## Output

- Valid records continue to processing.
- Invalid records are written to `data/rejected/` with a reason.
- Counts are reported by layer and destination.
