export type ShortlistPublishState = {
  publishedAt: string | null;
  publishedBy: string | null;
  version: number;
};

export type ComparisonRow = {
  id: string;
  name: string;
  region: string;
  country: string;
  description: string;
  status: string;
  isManual: boolean;
  publishedAt: string | null;
  estimatedCostPerPerson: number;
  compatibilityScore: number;
  activities: string[];
  accommodationOptions: Array<{ type: string; estimatedNightlyCost: number }>;
  advantages: string[];
  disadvantages: string[];
  feasibilityDetail: string;
  budgetDetail: string;
  suitabilityExplanation: string;
};

export type ParticipantDestination = {
  id: string;
  name: string;
  region: string;
  country: string;
  description: string;
  estimatedCostPerPerson: number;
  compatibilityScore: number;
  activities: string[];
  accommodationOptions: Array<{ type: string; estimatedNightlyCost: number }>;
  advantages: string[];
  disadvantages: string[];
  suitabilityExplanation: string;
  publishedAt: string;
};

export type ParticipantShortlist = {
  tripName: string;
  publishedAt: string;
  version: number;
  destinations: ParticipantDestination[];
};
