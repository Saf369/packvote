import { z } from "zod";

export const DESTINATION_OPTIONS = [
  "Beach coast",
  "City break",
  "Mountains",
  "Countryside",
  "Islands",
  "Winter sports",
  "Cultural capital",
  "Road trip",
];

export const INTEREST_OPTIONS = [
  "Food and drink",
  "Hiking and nature",
  "Museums and history",
  "Nightlife",
  "Wellness",
  "Photography",
  "Shopping",
  "Family friendly",
  "Adventure sports",
  "Relaxation",
];

export const ACCOMMODATION_OPTIONS = [
  "Budget hotel",
  "Boutique hotel",
  "Hostel",
  "Apartment",
  "Guesthouse",
  "Resort",
  "Camping",
  "Accessible room",
];

export const FOOD_OPTIONS = [
  "Vegetarian",
  "Vegan",
  "Gluten-free",
  "Halal",
  "Kosher",
  "Seafood",
  "Local cuisine",
  "No restrictions",
];

export const TRANSPORTATION_OPTIONS = [
  "Cheapest option",
  "Fastest option",
  "Train",
  "Direct flights",
  "Car rental",
  "Public transit",
  "Walking and cycling",
  "Accessible transport",
];

export const MAX_BUDGET = 100_000_000;
export const MAX_LIST_ITEMS = 30;
export const MAX_TEXT_LENGTH = 2000;

function optionList(options, label) {
  return z
    .preprocess((value) => {
      if (Array.isArray(value)) return value;
      if (typeof value !== "string" || value.trim() === "") return [];
      return value.split(",");
    }, z.array(z.string().trim().min(1).max(80)).max(MAX_LIST_ITEMS))
    .refine(
      (values) => values.every((value) => options.includes(value)),
      `Choose only available ${label}.`,
    );
}

const dateField = z
  .union([
    z.literal(""),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date."),
  ])
  .refine((value) => {
    if (!value) return true;
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Use a valid date.");

const budgetField = z
  .union([
    z.literal(""),
    z
      .string()
      .trim()
      .regex(/^\d+(?:\.\d{1,2})?$/, "Enter a valid budget amount."),
    z.number().finite().min(0).max(MAX_BUDGET),
  ])
  .refine(
    (value) => value === "" || Number(value) <= MAX_BUDGET,
    `Budget must be ${MAX_BUDGET} or less.`,
  );

const nameField = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .min(2, "Use at least 2 characters.")
    .max(120, "Use 120 characters or fewer."),
]);

const textField = z
  .string()
  .trim()
  .max(MAX_TEXT_LENGTH, `Use ${MAX_TEXT_LENGTH} characters or fewer.`)
  .default("");

const preferenceFields = z.object({
  name: nameField.default(""),
  budget: budgetField,
  availableFrom: dateField,
  availableTo: dateField,
  preferredDestinations: optionList(DESTINATION_OPTIONS, "destinations"),
  interests: optionList(INTEREST_OPTIONS, "interests"),
  accommodationPreferences: optionList(ACCOMMODATION_OPTIONS, "accommodation options"),
  foodPreferences: optionList(FOOD_OPTIONS, "food options"),
  transportationPreferences: optionList(TRANSPORTATION_OPTIONS, "transportation options"),
  specialRequirements: textField,
  additionalComments: textField,
});

function validateDateOrder(data, ctx) {
  if (
    data.availableFrom &&
    data.availableTo &&
    data.availableTo < data.availableFrom
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["availableTo"],
      message: "Availability end must be on or after the start date.",
    });
  }
}

function validateComplete(data, ctx) {
  validateDateOrder(data, ctx);

  if (!data.name) {
    ctx.addIssue({
      code: "custom",
      path: ["name"],
      message: "Enter the name you want the group to see.",
    });
  }
  if (data.budget === "" || Number(data.budget) <= 0) {
    ctx.addIssue({
      code: "custom",
      path: ["budget"],
      message: "Enter a budget greater than 0.",
    });
  }
  if (!data.availableFrom) {
    ctx.addIssue({
      code: "custom",
      path: ["availableFrom"],
      message: "Choose your first available travel date.",
    });
  }
  if (!data.availableTo) {
    ctx.addIssue({
      code: "custom",
      path: ["availableTo"],
      message: "Choose your last available travel date.",
    });
  }

  const requiredLists = [
    ["preferredDestinations", "Choose at least one destination or region."],
    ["interests", "Choose at least one interest."],
    ["accommodationPreferences", "Choose at least one accommodation preference."],
    ["foodPreferences", "Choose at least one food preference."],
    ["transportationPreferences", "Choose at least one transportation preference."],
  ];
  for (const [field, message] of requiredLists) {
    if (data[field].length === 0) {
      ctx.addIssue({ code: "custom", path: [field], message });
    }
  }
}

/** Incomplete answers are allowed while a participant is saving progress. */
export const preferenceDraftSchema = preferenceFields.superRefine(validateDateOrder);

/** A submitted survey must contain every core answer and valid budget/dates. */
export const preferenceSubmissionSchema = preferenceFields.superRefine(validateComplete);

export function parsePreferenceFormData(formData) {
  const value = (key) => {
    const raw = formData.get(key);
    return typeof raw === "string" ? raw : "";
  };
  const list = (key) =>
    formData
      .getAll(key)
      .filter((item) => typeof item === "string" && item.trim() !== "")
      .map((item) => item.trim());

  return {
    name: value("name"),
    budget: value("budget"),
    availableFrom: value("availableFrom"),
    availableTo: value("availableTo"),
    preferredDestinations: list("preferredDestinations"),
    interests: list("interests"),
    accommodationPreferences: list("accommodationPreferences"),
    foodPreferences: list("foodPreferences"),
    transportationPreferences: list("transportationPreferences"),
    specialRequirements: value("specialRequirements"),
    additionalComments: value("additionalComments"),
  };
}

export function toPreferenceFieldErrors(error) {
  return z.flattenError(error).fieldErrors;
}
