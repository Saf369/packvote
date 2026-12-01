# Deduplication

Duplicate and near-duplicate detection.

## Responsibilities

- Detect exact duplicates using stable observation keys.
- Detect likely duplicates from the same source, destination, item, and observation window.
- Preserve one accepted observation and report the others.
- Send ambiguous duplicates to review or rejection with a reason.

## Rules

- Never silently delete records.
- Never merge prices from different dates or sources into a single fabricated record.
