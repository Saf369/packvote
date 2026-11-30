# Data Collection and Recording

This document explains how genuine transport and accommodation observations should be
collected, recorded, validated, and kept separate from synthetic test data.

## Principles

1. **Observe, do not invent.** Every row in the raw price datasets must come from a real
   provider quote, receipt, published tariff, or authorised data feed.
2. **Respect provider terms.** Do not scrape websites against their terms of service,
   robots policy, or contractual restrictions. Use official APIs, partner feeds, manual
   quotes, or user-supplied records with consent.
3. **Record provenance.** Every observation needs a provider, a source reference, and an
   observation timestamp.
4. **Keep currencies explicit.** Prices are stored as plain INR numbers in columns ending
   in `_inr`. Do not include currency symbols or thousands separators.
5. **Separate raw and processed data.** Raw observations are immutable. Cleaning,
   feature engineering, and derived datasets belong in `datasets/processed/`.
6. **Never commit private data.** Genuine observations may contain commercially sensitive
   or personal information.

## Where files live

| Path | Purpose | Git status |
| --- | --- | --- |
| `datasets/raw/transport_prices.csv` | Tracked transport schema template | Committed, header-only |
| `datasets/raw/accommodation_prices.csv` | Tracked accommodation schema template | Committed, header-only |
| `datasets/raw/destinations.csv` | Nine destination metadata records | Committed |
| `datasets/raw/private/` | Genuine collected observations | Ignored |
| `datasets/processed/` | Cleaned and feature-ready outputs | Ignored |
| `tests/fixtures/synthetic/` | Clearly labelled synthetic test rows | Committed |

The two tracked price templates must remain header-only in Git. Copy a template into
`datasets/raw/private/` before adding genuine observations.

## Transport observation fields

| Field | Recording guidance |
| --- | --- |
| `observation_id` | Unique ID such as a UUID or `TRANSPORT-<date>-<sequence>` |
| `origin_city`, `origin_state` | Departure city and state |
| `destination` | One of the nine supported destination names |
| `transport_mode` | `bus`, `train`, or `cab` only |
| `distance_km` | Route distance in kilometres, greater than zero |
| `travel_date` | Intended travel date in `YYYY-MM-DD` format |
| `travel_month` | Month number `1`–`12`, matching `travel_date` |
| `season` | `winter`, `spring`, `summer`, `monsoon`, `autumn`, `post_monsoon`, or `all_year` |
| `is_weekend` | `1`/`0` or `true`/`false` for the travel date |
| `group_size` | Number of travellers covered by the quote |
| `vehicle_category` | Required for bus and cab observations, e.g. `ac_sleeper`, `sedan` |
| `train_class` | Required for train observations, e.g. `3A`, `2A`, `sleeper` |
| `advance_booking_days` | Days between observation and travel date; zero or greater |
| `price_inr` | Quoted price in INR as a plain number |
| `price_basis` | `per_person` for bus/train; `per_vehicle` for cab |
| `provider` | Operator, aggregator, hotel, or other price provider |
| `source` | URL, app name, counter quote reference, receipt reference, or feed name |
| `observed_at` | ISO-8601 timestamp with date and time, ideally with timezone |
| `availability_status` | `available`, `limited`, `sold_out`, `unavailable`, or `unknown` |

Never compare or train on mixed `price_basis` units. A cab `per_vehicle` price is not
interchangeable with a bus `per_person` price.

## Accommodation observation fields

| Field | Recording guidance |
| --- | --- |
| `observation_id` | Unique ID such as a UUID or `ACCOM-<date>-<sequence>` |
| `destination` | One of the nine supported destination names |
| `accommodation_type` | e.g. `hotel`, `homestay`, `resort`, `guesthouse` |
| `travel_date` | Check-in date in `YYYY-MM-DD` format |
| `travel_month` | Month number `1`–`12`, matching `travel_date` |
| `season` | Same season values as transport |
| `is_weekend` | `1`/`0` or `true`/`false` for the stay |
| `accommodation_category` | e.g. `budget`, `midrange`, `premium` |
| `guest_count` | Number of guests covered by the quote |
| `room_count` | Number of rooms covered by the quote |
| `nights` | Number of nights, greater than zero |
| `meal_plan` | `room_only`, `breakfast`, `half_board`, or `full_board` |
| `advance_booking_days` | Days between observation and check-in; zero or greater |
| `price_per_room_per_night_inr` | Price per room per night in INR, plain number |
| `taxes_inr` | Taxes and mandatory fees in INR, zero or greater |
| `provider` | Hotel, homestay, aggregator, or other provider |
| `source` | URL, app name, quote reference, receipt reference, or feed name |
| `observed_at` | ISO-8601 timestamp with date and time, ideally with timezone |
| `availability_status` | Same status values as transport |

Record taxes separately from the room price. Do not silently fold taxes into
`price_per_room_per_night_inr`.

## Collection workflow

1. Decide the destination, travel date, party size, and transport mode or room type.
2. Obtain a genuine quote from a permitted source.
3. Record the provider and source reference exactly.
4. Record `observed_at` immediately, with a timezone where possible.
5. Copy the relevant header from `datasets/raw/` into a file under
   `datasets/raw/private/`.
6. Add one row per observation. Do not overwrite an earlier observation to “correct” a
   price; add a new observation with a new ID and timestamp.
7. Run validation before using the data.
8. Move cleaned, derived outputs to `datasets/processed/`.

## Validation

From the `ml/` directory:

```bash
python scripts/validate_datasets.py datasets/raw
```

The validator checks required fields, destination names, duplicate observation IDs,
prices, dates, distance, transport price basis, transport modes, accommodation fields,
currency formatting, availability status, source/provider presence, and observation
timestamps.

## Synthetic data policy

Synthetic rows are allowed only in `tests/fixtures/synthetic/` and must be labelled:

```text
source = SYNTHETIC / PIPELINE TEST ONLY
provider = TEST_FIXTURE
```

Synthetic rows:

- must never be copied into `datasets/raw/`;
- must never be presented as genuine observations;
- must never be used to claim model accuracy or production performance;
- may be used only to exercise validation and pipeline code.

## Privacy and retention

- Do not record names, phone numbers, email addresses, payment details, or booking
  references that identify a person.
- Prefer aggregated quotes over user-specific receipts.
- Keep genuine raw observations in the ignored private directory.
- Delete private data when it is no longer needed for the approved purpose.
