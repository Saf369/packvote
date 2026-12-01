# Feature Engineering

Shared feature engineering for all prediction layers.

## Responsibilities

- Provide reusable, versioned feature transformations.
- Enforce feature schema and feature-version compatibility.
- Prevent data leakage through train-only fitting and group-aware splitting.
- Handle missing values and unknown categories consistently between training and
  inference.
- Document feature limitations when coverage is insufficient.

## Boundaries

- Layer-specific features stay inside the relevant layer.
- No model training or final estimator selection.
- No assumptions about dataset columns before inspection.
- Preprocessing must be fitted on training data only. Test or held-out data must never
  influence imputers, encoders, scalers, or category vocabularies.
- Related or near-duplicate observations must remain in the same split.

## Insufficient-data policy

Destinations or categories with too few observations must be reported as
underrepresented. They must not be hidden behind an overall average or presented as
reliable category-specific estimates.
