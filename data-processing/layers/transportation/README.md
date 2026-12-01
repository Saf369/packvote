# Transportation Data Layer

Separate handling for bus, train, and cab data.

## Rules

- Keep bus, train, and cab as separate submodules.
- Bus and train prices are expected to be per person; cab prices are expected to be per
  vehicle. Do not mix units.
- Do not assume route, distance, class, vehicle-category, or availability columns before
  inspecting the supplied datasets.
- Reject records with ambiguous price bases.
