# Storage

Safe storage for raw, processed, and rejected data.

## Layout

- `data/raw/` — owner-supplied source files, read-only.
- `data/processed/` — validated, normalized records.
- `data/rejected/` — rejected records and reasons.
- `logs/` — run logs and summaries.

## Rules

- Write atomically where possible.
- Keep manifests for source files and dataset versions.
- No secrets, credentials, or personal data in logs.
- Raw files are never overwritten.
