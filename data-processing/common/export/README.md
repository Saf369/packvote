# Export

Final CSV exports and coverage reports.

## Required outputs

- `accommodation.csv`
- `food.csv`
- `activities.csv`
- `collection_summary.csv`
- `destination_coverage.csv`

## Rules

- Use the canonical schemas and plain INR values.
- Coverage must show verified counts for every one of the nine destinations, including
  zero counts where no records exist.
- Never fill missing destinations or records with fabricated data.
- Export only validated and deduplicated records.
