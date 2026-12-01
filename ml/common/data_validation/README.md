# Data Validation

Shared validation for user-supplied datasets before any preprocessing or training.

## Responsibilities

- Define and version dataset manifests and validation contracts.
- Check required fields, missing values, duplicates, invalid prices, invalid dates,
  inconsistent units, and provenance fields.
- Report observation counts by destination and category.
- Report underrepresented destinations and categories explicitly.
- Reject or flag datasets that are insufficient for reliable training.

## Boundaries

- Does not assume dataset columns before inspection.
- Does not clean or transform data in place.
- Does not train or evaluate models.
- Raw data remains read-only.

## Preserved guidance

`DATA_COLLECTION.md` is preserved from Stage 3 and covers transport and accommodation
collection. Food and activities guidance will be added only after those datasets are
supplied and inspected.
