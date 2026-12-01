# Evaluation

Shared evaluation and reporting for prediction layers.

## Responsibilities

- Compute MAE in INR, RMSE, R², and MAPE only where mathematically meaningful.
- Report training and test sample counts.
- Report error distributions, actual-versus-predicted results, and residuals.
- Report performance by destination, transport mode, accommodation category, and other
  approved groups.
- Report coverage and underrepresented destinations.
- Store evaluation reports and plots with model and dataset versions.
- Compare candidates using held-out performance, error consistency, coverage, data
  quality, and generalization.

## Boundaries

- Does not train models.
- Does not hide poor-performing groups behind an overall average.
- Does not invent metrics, plots, or coverage.
- Does not mark a model production-ready without sufficient evidence.
