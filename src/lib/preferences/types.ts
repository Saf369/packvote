export type PreferenceFormValues = {
  name: string;
  budget: "" | string | number;
  availableFrom: string;
  availableTo: string;
  preferredDestinations: string[];
  interests: string[];
  accommodationPreferences: string[];
  foodPreferences: string[];
  transportationPreferences: string[];
  specialRequirements: string;
  additionalComments: string;
};

export type PreferenceFieldErrors = Partial<
  Record<keyof PreferenceFormValues, string[]>
>;

export type PreferenceState = {
  status: "idle" | "success" | "error";
  message: string;
  errors?: PreferenceFieldErrors;
  values?: PreferenceFormValues;
  savedAt?: string;
  submittedAt?: string;
  nextStep?: number;
  submitted?: boolean;
  closed?: boolean;
};

export type PreferenceCollectionState = {
  status: "idle" | "success" | "error";
  message: string;
};

export type PreferenceRecord = {
  id: string;
  status: "draft" | "submitted";
  submittedAt: string | null;
  updatedAt: string;
  budget: number;
  availableFrom: string | null;
  availableTo: string | null;
  preferredDestinations: string[];
  interests: string[];
  accommodationPreferences: string[];
  foodPreferences: string[];
  transportationPreferences: string[];
  additionalRequirements: string;
  specialRequirements: string;
  additionalComments: string;
};

export const initialPreferenceState: PreferenceState = {
  status: "idle",
  message: "",
};

export const initialPreferenceCollectionState: PreferenceCollectionState = {
  status: "idle",
  message: "",
};
