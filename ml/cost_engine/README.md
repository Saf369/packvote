# Cost Engine

Central trip-cost aggregation module.

## Responsibilities

- Combine outputs from the transport, accommodation, food, and activities layers.
- Calculate a total trip estimate from layer outputs.
- Preserve the model version and dataset version behind every layer contribution.
- Report missing or experimental layer outputs clearly instead of silently substituting
  values.

## Boundaries

- Depends on public layer outputs, not layer internals.
- Does not train models.
- Does not contain API endpoints.
- Does not invent prices or fill gaps with synthetic estimates.
- Currency and unit conversion rules will be defined only after dataset inspection.
