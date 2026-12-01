# Common Configuration

Central, non-secret configuration for the data-processing project.

## Responsibilities

- Define the approved nine destinations in one place.
- Define source adapters, source types, licensing notes, and coverage rules.
- Define dataset paths, export paths, timeouts, retry limits, and rate limits.
- Read credentials from environment variables by name, never from committed values.

## Rules

- No API keys, tokens, cookies, or private credentials.
- No dataset copies.
- Configuration affecting reproducibility must be versioned.
