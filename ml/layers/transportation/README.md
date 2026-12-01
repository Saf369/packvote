# Transportation Layer

Independent transport cost prediction for bus, train, and cab.

## Structure

- `bus/` — bus fare prediction.
- `train/` — train fare prediction.
- `cab/` — cab fare prediction.

## Rules

- Keep the three modes as separate modules and separate model lifecycles.
- Bus and train targets are expected to be per-person; cab targets are expected to be
  per-vehicle. Never mix these units in training or evaluation.
- Do not assume vehicle categories, train classes, routes, or columns before dataset
  inspection.
- Shared feature and evaluation logic belongs in `common/`.

## State

No implementation, dataset, or model exists yet.
