export type ScoreWeights = {
  budget: number;
  date: number;
  interest: number;
  feasibility: number;
  accommodation: number;
};

export type AiConfig = {
  apiKey: string;
  model: string;
  promptName: string;
  promptVersion: number;
  promptVariant: string;
  maxAttempts: number;
  temperature: number;
  maxOutputTokens: number;
  timeoutMs: number;
  costPerMillionInputTokens: number;
  costPerMillionOutputTokens: number;
  defaultPromptVariant: string;
  weights: ScoreWeights;
};

export type GeminiUsage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

export type ScoreComponent = {
  score: number;
  weight: number;
  detail: string;
};

export type ScoreBreakdown = {
  score: number;
  components: Record<keyof ScoreWeights, ScoreComponent>;
  explanation: string;
};

export type RecommendationRecord = {
  id: string;
  name: string;
  region: string;
  country: string;
  description: string;
  estimatedCostPerPerson: number;
  activities: string[];
  accommodationOptions: Array<{ type: string; estimatedNightlyCost: number }>;
  advantages: string[];
  disadvantages: string[];
  potentialConflicts: string[];
  suitabilityExplanation: string;
  compatibilityScore: number;
  scoreBreakdown: ScoreBreakdown | null;
  status: string;
  acceptedAt: string | null;
  publishedAt: string | null;
  isManual: boolean;
  generatedAt: string | null;
  promptVersion: number | null;
  promptVariant: string | null;
  model: string | null;
};

export type RecommendationGeneration = {
  id: string;
  status: string;
  promptName: string;
  promptVersion: number;
  promptVariant: string;
  promptSelection: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCost: number;
  latencyMs: number;
  attempts: number;
  errorMessage: string | null;
  createdAt: string;
  destinationCount: number;
};

export type RecommendationReadiness = {
  canGenerate: boolean;
  complete: boolean;
  closed: boolean;
  submitted: number;
  total: number;
  reason: string;
};

export type RecommendationDashboardData = {
  tripId: string;
  tripName: string;
  tripStatus: string;
  archivedAt: string | null;
  startingLocation: string;
  readiness: RecommendationReadiness;
  recommendations: RecommendationRecord[];
  acceptedCount: number;
  shortlist: {
    publishedAt: string | null;
    publishedBy: string | null;
    version: number;
    publishedCount: number;
  };
  latestGeneration: RecommendationGeneration | null;
};

export type RecommendationState = {
  status: "idle" | "success" | "error";
  message: string;
  generatedCount?: number;
  reused?: boolean;
  fieldErrors?: Record<string, string>;
};

export const initialRecommendationState: RecommendationState = {
  status: "idle",
  message: "",
};
