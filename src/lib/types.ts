export type Gender = "male" | "female";

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

export type GoalType = "cut" | "bulk" | "recomp" | "maintain";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type MealGrade = "S" | "A" | "B" | "C" | "D";

export interface UserProfile {
  name: string;
  gender: Gender;
  age: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  updatedAt: string;
}

export interface BodyMetricEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  bodyFatPct?: number;
  fatMassKg?: number;
  leanBodyMassKg?: number;
  note?: string;
  createdAt: string;
}

export interface GoalItem {
  id: string;
  title: string;
  type: GoalType;
  targetWeightKg?: number;
  targetBodyFatPct?: number;
  weeklyRateKg: number; // positive magnitude e.g. 0.5 kg/week
  targetDate?: string; // YYYY-MM-DD
  description?: string;
  isActive: boolean;
  isCompleted: boolean;
  createdAt: string;
}

export interface NutritionOverride {
  enabled: boolean;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterMl: number;
}

export interface SafetyWarning {
  level: "info" | "warning" | "danger";
  message: string;
}

export interface NutritionPlanResult {
  bmr: number;
  bmrFormula: "Katch-McArdle" | "Mifflin-St Jeor";
  tdee: number;
  dailyDeltaKcal: number; // target - tdee
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterMl: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  mealSplit: Record<MealType, { label: string; pct: number; calories: number; proteinG: number }>;
  isOverridden: boolean;
  warnings: SafetyWarning[];
}

export interface MealFoodItem {
  id: string;
  name: string;
  amount: string; // e.g. "150g", "1 chén"
  grams?: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
}

export interface MealScoreBreakdown {
  total: number; // 0 - 100
  grade: MealGrade;
  proteinScore: number; // max 30
  macroFitScore: number; // max 30
  qualityScore: number; // max 25
  processingScore: number; // max 15
  summary: string;
  tip: string;
  reasons: string[];
}

export interface MealEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  mealType: MealType;
  title: string;
  photoDataUrl?: string;
  items: MealFoodItem[];
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  addedOilOrSauce: boolean;
  processingLevel: "whole" | "mixed" | "processed";
  aiAnalyzed: boolean;
  aiNotes?: string;
  score: MealScoreBreakdown;
  createdAt: string;
  updatedAt: string;
}

export interface FavoriteMeal {
  id: string;
  title: string;
  mealType: MealType;
  items: MealFoodItem[];
  processingLevel: "whole" | "mixed" | "processed";
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  totalFiberG: number;
  useCount: number;
  createdAt: string;
}

export interface DailyStatus {
  date: string; // YYYY-MM-DD
  isComplete: boolean;
  note?: string;
  updatedAt: string;
}

export interface PhysiqueAnalysisResult {
  summary: string;
  estimatedBfRange: string;
  postureNotes: string[];
  strengths: string[];
  focusAreas: string[];
  recommendedSplit: string;
  weeklyPlan: { day: string; focus: string; keyExercises: string[] }[];
  nutritionAdvice: string;
  confidenceNote: string;
}

export interface PhysiqueRecord {
  id: string;
  date: string; // YYYY-MM-DD
  frontPhotoDataUrl?: string;
  sidePhotoDataUrl?: string;
  backPhotoDataUrl?: string;
  weightKg?: number;
  bodyFatPct?: number;
  analysis?: PhysiqueAnalysisResult;
  aiModel?: string;
  createdAt: string;
}

export interface AppSettings {
  geminiApiKey: string;
  geminiModel: string;
  nutritionOverride: NutritionOverride;
  updatedAt: string;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  includePhotos: boolean;
  profile: UserProfile | null;
  settings: Omit<AppSettings, "geminiApiKey">;
  bodyMetrics: BodyMetricEntry[];
  goals: GoalItem[];
  meals: MealEntry[];
  favorites: FavoriteMeal[];
  dailyStatuses: DailyStatus[];
  physiqueRecords: PhysiqueRecord[];
}
