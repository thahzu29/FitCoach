import { MEAL_TYPE_META, roundInt } from "./nutrition";
import type {
  GoalType,
  MealGrade,
  MealScoreBreakdown,
  MealType,
  NutritionPlanResult,
} from "./types";

export function getGradeFromScore(total: number): MealGrade {
  if (total >= 88) return "S";
  if (total >= 75) return "A";
  if (total >= 60) return "B";
  if (total >= 45) return "C";
  return "D";
}

export const GRADE_STYLE: Record<
  MealGrade,
  { badge: string; text: string; bar: string; label: string }
> = {
  S: {
    badge: "bg-emerald-600 text-white",
    text: "text-emerald-700",
    bar: "bg-emerald-500",
    label: "Xuất sắc",
  },
  A: {
    badge: "bg-teal-500 text-white",
    text: "text-teal-700",
    bar: "bg-teal-500",
    label: "Rất tốt",
  },
  B: {
    badge: "bg-sky-500 text-white",
    text: "text-sky-700",
    bar: "bg-sky-500",
    label: "Khá tốt",
  },
  C: {
    badge: "bg-amber-500 text-white",
    text: "text-amber-700",
    bar: "bg-amber-500",
    label: "Cần cân đối",
  },
  D: {
    badge: "bg-rose-500 text-white",
    text: "text-rose-700",
    bar: "bg-rose-500",
    label: "Chưa phù hợp",
  },
};

export function scoreMeal(params: {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  mealType: MealType;
  processingLevel: "whole" | "mixed" | "processed";
  addedOilOrSauce: boolean;
  plan: NutritionPlanResult | null;
  goalType: GoalType;
}): MealScoreBreakdown {
  const {
    calories,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    mealType,
    processingLevel,
    addedOilOrSauce,
    plan,
    goalType,
  } = params;

  const safeKcal = Math.max(1, calories);
  const pct = MEAL_TYPE_META[mealType].defaultPct;
  const targetMealKcal = plan ? plan.calories * pct : 2000 * pct;
  const targetMealProtein = plan ? plan.proteinG * pct : 120 * pct;
  const proteinRatioPct = (proteinG * 4 * 100) / safeKcal;
  const reasons: string[] = [];

  // 1. Protein Score (0 - 30): density + reaching meal target
  const targetDensity = goalType === "cut" || goalType === "recomp" ? 28 : 22;
  const densityPart = Math.min(18, (proteinRatioPct / targetDensity) * 18);
  const amountPart =
    mealType === "snack"
      ? Math.min(12, (proteinG / Math.max(12, targetMealProtein)) * 12)
      : Math.min(12, (proteinG / Math.max(20, targetMealProtein)) * 12);
  const proteinScore = roundInt(Math.min(30, densityPart + amountPart));

  if (proteinRatioPct >= targetDensity) {
    reasons.push(`Mật độ đạm tốt (${roundInt(proteinRatioPct)}% năng lượng bữa).`);
  } else {
    reasons.push(
      `Đạm chiếm ${roundInt(proteinRatioPct)}% kcal, hơi thấp so với mục tiêu (~${targetDensity}%).`
    );
  }

  // 2. Macro / Calorie Fit vs Active Goal (0 - 30)
  const kcalRatio = calories / Math.max(100, targetMealKcal);
  let macroFitScore = 30;
  if (goalType === "cut") {
    if (kcalRatio > 1.25) macroFitScore -= Math.min(18, (kcalRatio - 1.15) * 35);
    else if (kcalRatio > 1.1) macroFitScore -= 6;
    else if (kcalRatio < 0.55 && mealType !== "snack") macroFitScore -= 8;
    if (mealType === "dinner" && carbsG > 65 && kcalRatio > 1.1) {
      macroFitScore -= 5;
      reasons.push("Bữa tối khi giảm mỡ hơi dư tinh bột và calo.");
    }
  } else if (goalType === "bulk") {
    if (kcalRatio < 0.65 && mealType !== "snack") {
      macroFitScore -= 12;
      reasons.push("Khẩu phần hơi ít so với nhu cầu tăng cơ.");
    } else if (kcalRatio > 1.4) {
      macroFitScore -= 8;
    }
  } else {
    if (kcalRatio > 1.3 || kcalRatio < 0.5) macroFitScore -= 12;
    else if (kcalRatio > 1.15) macroFitScore -= 5;
  }

  const fatPct = (fatG * 9 * 100) / safeKcal;
  if (fatPct > 42) {
    macroFitScore -= 7;
    reasons.push(`Tỷ lệ chất béo cao (${roundInt(fatPct)}% kcal).`);
  }
  if (addedOilOrSauce) {
    macroFitScore -= 3;
    reasons.push("Đã cộng thêm dầu mỡ/sốt ẩn.");
  }
  macroFitScore = roundInt(Math.max(4, Math.min(30, macroFitScore)));

  // 3. Quality & Fiber Score (0 - 25)
  const targetMealFiber = mealType === "snack" ? 3 : 7;
  let qualityScore = Math.min(17, (fiberG / targetMealFiber) * 17);
  if (processingLevel === "whole") qualityScore += 8;
  else if (processingLevel === "mixed") qualityScore += 4;
  else qualityScore += 0;
  qualityScore = roundInt(Math.max(2, Math.min(25, qualityScore)));

  if (fiberG < targetMealFiber * 0.6 && mealType !== "snack") {
    reasons.push("Thiếu chất xơ / rau xanh cho bữa chính.");
  } else if (fiberG >= targetMealFiber) {
    reasons.push(`Chất xơ đạt mức tốt (${fiberG}g).`);
  }

  // 4. Processing / Hidden fat & sugar penalty (0 - 15)
  let processingScore = 15;
  if (processingLevel === "mixed") processingScore = 10;
  if (processingLevel === "processed") processingScore = 4;
  if (addedOilOrSauce) processingScore = Math.max(2, processingScore - 3);
  processingScore = roundInt(processingScore);

  const total = roundInt(
    Math.max(0, Math.min(100, proteinScore + macroFitScore + qualityScore + processingScore))
  );
  const grade = getGradeFromScore(total);

  let tip = "Bữa ăn cân đối, tiếp tục duy trì!";
  if (proteinScore < 20) {
    tip = "Bổ sung thêm 15–25g đạm nạc (ức gà, cá, trứng, đậu phụ hoặc whey) ở bữa này hoặc bữa kế.";
  } else if (qualityScore < 16) {
    tip = "Thêm 1 nắm rau xanh hoặc trái cây ít đường để tăng chất xơ và độ no lâu.";
  } else if (processingScore <= 7) {
    tip = "Ưu tiên luộc/hấp/áp chảo ít dầu và giảm đồ chế biến sẵn để kiểm soát calo ẩn.";
  } else if (goalType === "cut" && kcalRatio > 1.2) {
    tip = "Bữa này hơi vượt ngân sách calo giảm mỡ — hãy cân đối giảm tinh bột/dầu ở bữa sau.";
  } else if (goalType === "bulk" && kcalRatio < 0.7) {
    tip = "Đang ở mục tiêu tăng cơ nhưng bữa hơi nhẹ calo — có thể thêm cơm/yến mạch hoặc bữa phụ.";
  }

  const summary = `${GRADE_STYLE[grade].label} cho mục tiêu ${
    goalType === "cut"
      ? "Giảm mỡ"
      : goalType === "bulk"
      ? "Tăng cơ"
      : goalType === "recomp"
      ? "Recomp"
      : "Duy trì"
  }.`;

  return {
    total,
    grade,
    proteinScore,
    macroFitScore,
    qualityScore,
    processingScore,
    summary,
    tip,
    reasons,
  };
}
