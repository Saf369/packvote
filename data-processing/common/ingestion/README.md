# Ingestion

Approved data-source adapters.

## Supported source types

- Kaggle datasets with permitted licences.
- Hugging Face datasets with permitted licences.
- Public APIs with valid access terms.
- Official accommodation and hotel websites.
- Restaurant websites and published menus.
- Official attraction and activity operator websites.

## Rules

- Prefer structured APIs and downloadable datasets.
- Respect licensing, terms of service, robots directives, rate limits, and API quotas.
- Never bypass authentication, paywalls, CAPTCHAs, or access restrictions.
- Verify which of the nine destinations a source actually covers before accepting data.
- Keep credentials in environment variables.
- Record source name, URL or dataset reference, and observation or source date.
