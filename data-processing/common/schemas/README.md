# Schemas

Canonical, versioned schemas for the three data layers.

## Expected contracts

- Accommodation record schema.
- Food record schema.
- Activities record schema.
- Rejected-record schema with rejection reason.
- Collection summary and destination coverage schemas.

## Rules

- Use consistent INR price fields and explicit price-basis fields.
- Do not assume source columns. Map inspected source columns to canonical schemas.
- Schema changes must be versioned and must not silently change existing exports.
