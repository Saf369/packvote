# Feature Engineering and Preprocessing

This document describes the Stage 4 feature specifications and preprocessing pipelines.
No model estimator is trained in this stage.

## Models

| Model | Mode | Target | Target unit |
| --- | --- | --- | --- |
| Transport — bus | `bus` | `price_inr` | `per_person` |
| Transport — train | `train` | `price_inr` | `per_person` |
| Transport — cab | `cab` | `price_inr` | `per_vehicle` |
| Accommodation | — | `price_per_room_per_night_inr` | `per_room_per_night` |

Bus, train, and cab each have a separate pipeline and specification. A per-vehicle cab
fare must never be mixed with a per-person bus or train fare, in training or evaluation.

## Transport features

| Feature | Role |
| --- | --- |
| `origin_city` | Categorical |
| `origin_state` | Categorical |
| `destination` | Categorical |
| `season` | Categorical |
| `is_weekend` | Categorical indicator |
| `vehicle_category` | Categorical for bus and cab |
| `train_class` | Categorical for train |
| `distance_km` | Numerical |
| `travel_month` | Numerical (1–12) |
| `group_size` | Numerical |
| `advance_booking_days` | Numerical |

`transport_mode` and `price_basis` are checked by the schema validator to make sure the
frame contains only the expected mode and unit. They are not model features.

## Accommodation features

| Feature | Role |
| --- | --- |
| `destination` | Categorical |
| `accommodation_type` | Categorical |
| `season` | Categorical |
| `is_weekend` | Categorical indicator |
| `accommodation_category` | Categorical |
| `meal_plan` | Categorical |
| `travel_month` | Numerical (1–12) |
| `guest_count` | Numerical |
| `room_count` | Numerical |
| `nights` | Numerical |
| `advance_booking_days` | Numerical |

`travel_date` is used for grouping and leakage checks, not as a model feature.
`observation_id`, `provider`, `source`, `observed_at`, `availability_status`, `taxes_inr`,
and the target are excluded from the feature matrix.

## Pipeline structure

Each pipeline is a scikit-learn `Pipeline` with two top-level steps:

1. `schema` — `FeatureSchemaValidator` enforces required columns, numeric features, a
   non-empty frame, and constant `transport_mode` / `price_basis` values.
2. `columns` — `ColumnTransformer` with `remainder="drop"`:
   - `cat` — `SimpleImputer(strategy="most_frequent")` then
     `OneHotEncoder(handle_unknown="ignore", sparse_output=False)`.
   - `num` — numeric coercion, `SimpleImputer(strategy="median")`, then
     `StandardScaler()`.

Because the validator is part of the pipeline, the same schema rules apply during
`fit` and `transform`. The fitted pipeline owns all imputer, encoder, and scaler state,
so inference uses exactly the training-time transformation.

## Feature selection

`ColumnTransformer` receives only the feature columns from the specification. Everything
else is dropped. This prevents identifiers, free text, targets, and future-stage columns
from entering the model matrix by accident.

## Leakage prevention

- Preprocessing is fit on the training split only. `transform` never refits imputers,
  encoders, or scalers.
- Splitting is group-aware through `GroupShuffleSplit`. By default:
  - transport groups: `origin_city`, `origin_state`, `destination`, `transport_mode`,
    `travel_date`;
  - accommodation groups: `destination`, `accommodation_type`, `travel_date`.
- `assert_no_group_overlap` rejects splits where a group or `observation_id` appears in
  both train and test.
- Near-duplicate observations for the same route and travel date stay in one split.
- `travel_date` is not a feature, reducing direct date memorisation.
- Target columns are never included in the feature matrix.

## Unknown categories

`OneHotEncoder(handle_unknown="ignore")` allows inference on categories that were absent
during training. Unknown values produce an all-zero encoded group instead of raising an
error. This keeps the API usable for new origins or providers, but it also means the
model cannot distinguish a genuinely new category from an uninformative one. Predictions
for unseen categories should be reported with lower confidence.

## Insufficient training data

The pipelines are defined, but no genuine observations exist yet. Until enough data is
collected, the following limits apply:

- **Per-category minimums.** A destination, origin, vehicle category, train class,
  accommodation type, accommodation category, or meal plan with only a handful of
  observations cannot support a reliable category-specific effect. As a planning
  guideline, aim for at least 30 observations per destination and mode and at least 10
  per season or month before treating category estimates as meaningful. This is guidance,
  not a trained result.
- **State and city coverage.** Origins outside the training cities will fall back to an
  all-zero encoding. They should be treated as low-confidence estimates.
- **Rare categories.** Grouping rare vehicle categories, train classes, accommodation
  types, or meal plans into an `other` bucket may be necessary before training. That
  grouping must be learned from the training split only.
- **Numerical imputation.** Median imputation is simple and robust for small samples, but
  it hides missingness. If missing `distance_km` or `advance_booking_days` is common,
  add explicit missing-indicator features in a later stage.
- **Monthly and seasonal effects.** With few observations per month or season, those
  coefficients will be unstable. Prefer season over month until monthly coverage is
  adequate.
- **Destination pooling.** Destinations with insufficient data should be pooled by
  state or destination category, or reported as low-confidence, rather than given a
  precise point estimate.
- **No synthetic accuracy claims.** Synthetic fixtures exercise the pipeline only. They
  must never be used to claim accuracy, fit final models, or populate production
  training data.

## What is not modelled yet

The feature set does not include weather, holidays and festivals, fuel prices, dynamic
pricing, provider identity, cancellation terms, availability at observation time, or
route-level road conditions. These may be added in later stages only when genuine,
consistently recorded data exists.

## Testing

Tests cover:

- feature specifications and target-unit separation;
- required-column, numeric, mode, and price-basis validation;
- fit and transform for all three transport modes and accommodation;
- missing-value imputation;
- unknown-category handling;
- feature selection;
- train-only fitting of imputers, encoders, and scalers;
- group-aware splitting and leakage detection.

Run them from `ml/`:

```bash
pytest
```
