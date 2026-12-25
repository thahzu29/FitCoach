import type {
  ActivityLevel,
  BodyMetricEntry,
  Gender,
  GoalItem,
  GoalType,
  MealType,
  NutritionOverride,
  NutritionPlanResult,
  SafetyWarning,
  UserProfile,
} from "./types";

export const ACTIVITY_LEVELS: Record<
  ActivityLevel,
  { label: string; shortLabel: string; factor: number; desc: string }
> = {
  sedentary: {
    label: "Ít vận động",
    shortLabel: "Ít",
    factor: 1.2,
    desc: "Ngồi nhiều, hầu như không tập luyện",
  },
  light: {
    label: "Vận động nhẹ (1–3 buổi/tuần)",
    shortLabel: "Nhẹ",
    factor: 1.375,
    desc: "Tập nhẹ hoặc đi bộ đều đặn",
  },
  moderate: {
    label: "Vận động vừa (3–5 buổi/tuần)",
    shortLabel: "Vừa",
    factor: 1.55,
    desc: "Tập tạ/cardio ổn định hàng tuần",
  },
  active: {
    label: "Năng động (6–7 buổi/tuần)",
    shortLabel: "Cao",
    factor: 1.725,
    desc: "Tập cường độ cao gần như mỗi ngày",
  },
  very_active: {
    label: "Rất năng động (VĐV / lao động nặng)",
    shortLabel: "Rất cao",
    factor: 1.9,
    desc: "Tập 2 buổi/ngày hoặc công việc nặng",
  },
};

export const GOAL_TYPE_META: Record<
  GoalType,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    defaultRateKg: number;
    desc: string;
  }
> = {
  cut: {
    label: "Giảm mỡ (Cut)",
    shortLabel: "Giảm mỡ",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    defaultRateKg: 0.5,
    desc: "Thâm hụt calo kiểm soát, ưu tiên giữ cơ nạc",
  },
  recomp: {
    label: "Tái cấu trúc cơ thể (Recomp)",
    shortLabel: "Recomp",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    defaultRateKg: 0.15,
    desc: "Giữ cân hoặc giảm nhẹ, đạm cao để tăng cơ giảm mỡ song song",
  },
  maintain: {
    label: "Duy trì phong độ (Maintain)",
    shortLabel: "Duy trì",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    defaultRateKg: 0,
    desc: "Ăn ngang TDEE, ổn định năng lượng và hiệu suất tập",
  },
  bulk: {
    label: "Tăng cơ sạch (Lean Bulk)",
    shortLabel: "Tăng cơ",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    defaultRateKg: 0.25,
    desc: "Dư thừa calo vừa phải để tối ưu tăng cơ, hạn chế tích mỡ",
  },
};

export const MEAL_TYPE_META: Record<
  MealType,
  { label: string; shortLabel: string; defaultPct: number; defaultTime: string }
> = {
  breakfast: { label: "Bữa sáng", shortLabel: "Sáng", defaultPct: 0.25, defaultTime: "07:30" },
  lunch: { label: "Bữa trưa", shortLabel: "Trưa", defaultPct: 0.35, defaultTime: "12:00" },
  dinner: { label: "Bữa tối", shortLabel: "Tối", defaultPct: 0.28, defaultTime: "19:00" },
  snack: { label: "Bữa phụ", shortLabel: "Phụ", defaultPct: 0.12, defaultTime: "16:00" },
};

export const KCAL_PER_KG_FAT = 7700;

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function roundInt(val: number): number {
  return Math.round(val);
}

/** Sync Fat Mass (kg), Body Fat (%), and Lean Body Mass (kg) without contradiction */
export function syncBodyComposition(params: {
  weightKg: number;
  bodyFatPct?: number;
  fatMassKg?: number;
  changed: "weight" | "bf" | "fat";
}): { bodyFatPct?: number; fatMassKg?: number; leanBodyMassKg?: number } {
  const { weightKg, changed } = params;
  if (!weightKg || weightKg <= 0) return {};

  let bf = params.bodyFatPct;
  let fat = params.fatMassKg;

  if (changed === "bf") {
    if (bf !== undefined && bf >= 0 && bf <= 70) {
      fat = round1((weightKg * bf) / 100);
    } else {
      fat = undefined;
    }
  } else if (changed === "fat") {
    if (fat !== undefined && fat >= 0 && fat <= weightKg * 0.7) {
      bf = round1((fat / weightKg) * 100);
    } else {
      bf = undefined;
    }
  } else {
    // weight changed: keep BF% if available and recompute fat mass
    if (bf !== undefined && bf >= 0 && bf <= 70) {
      fat = round1((weightKg * bf) / 100);
    } else if (fat !== undefined && fat >= 0 && fat <= weightKg * 0.7) {
      bf = round1((fat / weightKg) * 100);
    }
  }

  const lbm = fat !== undefined ? round1(Math.max(0, weightKg - fat)) : undefined;
  return {
    bodyFatPct: bf !== undefined ? round1(bf) : undefined,
    fatMassKg: fat !== undefined ? round1(fat) : undefined,
    leanBodyMassKg: lbm,
  };
}

export function calculateBmi(weightKg: number, heightCm: number): number {
  const h = heightCm / 100;
  if (h <= 0) return 0;
  return round1(weightKg / (h * h));
}

export function getBmiLabel(bmi: number): string {
  if (bmi <= 0) return "—";
  if (bmi < 18.5) return "Thiếu cân";
  if (bmi < 23) return "Bình thường (Chuẩn châu Á)";
  if (bmi < 25) return "Thừa cân nhẹ";
  if (bmi < 30) return "Tiền béo phì / Béo phì độ I";
  return "Béo phì độ II+";
}

export function calculateBmr(params: {
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  bodyFatPct?: number;
}): { bmr: number; formula: "Katch-McArdle" | "Mifflin-St Jeor" } {
  const { weightKg, heightCm, age, gender, bodyFatPct } = params;
  if (bodyFatPct !== undefined && bodyFatPct >= 3 && bodyFatPct <= 60) {
    const lbm = weightKg * (1 - bodyFatPct / 100);
    return {
      bmr: roundInt(370 + 21.6 * lbm),
      formula: "Katch-McArdle",
    };
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return {
    bmr: roundInt(gender === "male" ? base + 5 : base - 161),
    formula: "Mifflin-St Jeor",
  };
}

export function buildNutritionPlan(params: {
  profile: UserProfile | null;
  latestMetric: BodyMetricEntry | null;
  activeGoal: GoalItem | null;
  override?: NutritionOverride | null;
}): NutritionPlanResult | null {
  const { profile, latestMetric, activeGoal, override } = params;
  if (!profile || !latestMetric || latestMetric.weightKg <= 0 || profile.heightCm <= 0) {
    return null;
  }

  const { bmr, formula } = calculateBmr({
    weightKg: latestMetric.weightKg,
    heightCm: profile.heightCm,
    age: profile.age,
    gender: profile.gender,
    bodyFatPct: latestMetric.bodyFatPct,
  });

  const factor = ACTIVITY_LEVELS[profile.activityLevel]?.factor ?? 1.375;
  const tdee = roundInt(bmr * factor);
  const goalType: GoalType = activeGoal?.type ?? "maintain";
  const rateKg = activeGoal?.weeklyRateKg ?? GOAL_TYPE_META[goalType].defaultRateKg;

  let dailyDeltaKcal = 0;
  if (goalType === "cut") {
    dailyDeltaKcal = -roundInt((Math.abs(rateKg) * KCAL_PER_KG_FAT) / 7);
  } else if (goalType === "bulk") {
    dailyDeltaKcal = roundInt((Math.abs(rateKg) * KCAL_PER_KG_FAT) / 7);
  } else if (goalType === "recomp") {
    dailyDeltaKcal = -roundInt((Math.min(Math.abs(rateKg), 0.25) * KCAL_PER_KG_FAT) / 7);
  } else {
    dailyDeltaKcal = 0;
  }

  const autoCalories = roundInt(Math.max(800, tdee + dailyDeltaKcal));

  // Protein calculation based on LBM if known, else body weight
  const lbm =
    latestMetric.leanBodyMassKg ??
    (latestMetric.bodyFatPct !== undefined
      ? latestMetric.weightKg * (1 - latestMetric.bodyFatPct / 100)
      : latestMetric.weightKg * (profile.gender === "male" ? 0.8 : 0.72));

  let proteinG: number;
  if (goalType === "cut") {
    proteinG = roundInt(
      latestMetric.bodyFatPct !== undefined ? lbm * 2.2 : latestMetric.weightKg * 1.9
    );
  } else if (goalType === "recomp") {
    proteinG = roundInt(
      latestMetric.bodyFatPct !== undefined ? lbm * 2.1 : latestMetric.weightKg * 1.85
    );
  } else if (goalType === "bulk") {
    proteinG = roundInt(latestMetric.weightKg * 1.8);
  } else {
    proteinG = roundInt(latestMetric.weightKg * 1.6);
  }

  // Fat floor: ~0.75-0.9g/kg or 25% calories
  const minFatG = roundInt(latestMetric.weightKg * 0.7);
  const autoFatG = roundInt(Math.max(minFatG, (autoCalories * 0.25) / 9));

  // Remaining calories go to carbs
  const carbsCalories = Math.max(0, autoCalories - proteinG * 4 - autoFatG * 9);
  const autoCarbsG = roundInt(carbsCalories / 4);
  const autoFiberG = roundInt(Math.max(22, (autoCalories / 1000) * 14));
  const autoWaterMl = roundInt(Math.max(2000, latestMetric.weightKg * 35));

  const isOverridden = Boolean(override?.enabled && override.calories > 0);
  const calories = isOverridden ? roundInt(override!.calories) : autoCalories;
  const finalProteinG = isOverridden ? roundInt(override!.proteinG) : proteinG;
  const finalCarbsG = isOverridden ? roundInt(override!.carbsG) : autoCarbsG;
  const finalFatG = isOverridden ? roundInt(override!.fatG) : autoFatG;
  const finalFiberG = isOverridden ? roundInt(override!.fiberG) : autoFiberG;
  const finalWaterMl = isOverridden ? roundInt(override!.waterMl) : autoWaterMl;

  const macroKcalSum = Math.max(1, finalProteinG * 4 + finalCarbsG * 4 + finalFatG * 9);
  const proteinPct = roundInt((finalProteinG * 4 * 100) / macroKcalSum);
  const carbsPct = roundInt((finalCarbsG * 4 * 100) / macroKcalSum);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  const warnings: SafetyWarning[] = [];
  const floorKcal = profile.gender === "male" ? 1500 : 1200;

  if (calories < floorKcal) {
    warnings.push({
      level: "danger",
      message: `Mức calo mục tiêu (${calories} kcal) thấp hơn ngưỡng tối thiểu khuyến nghị cho ${
        profile.gender === "male" ? "nam" : "nữ"
      } (${floorKcal} kcal/ngày). Nên giảm tốc độ giảm cân để bảo toàn cơ bắp và nội tiết.`,
    });
  } else if (calories < bmr) {
    warnings.push({
      level: "warning",
      message: `Calo mục tiêu (${calories} kcal) đang thấp hơn BMR (${bmr} kcal). Hãy theo dõi sát năng lượng tập luyện, giấc ngủ và cân nhắc giảm nhẹ mức thâm hụt.`,
    });
  }

  if (goalType === "cut" && Math.abs(rateKg) > latestMetric.weightKg * 0.01) {
    warnings.push({
      level: "warning",
      message: `Tốc độ giảm ${rateKg} kg/tuần vượt 1% trọng lượng cơ thể (${round1(
        latestMetric.weightKg * 0.01
      )} kg/tuần). Dễ mất cơ và mệt mỏi; khuyến nghị 0.5%–0.75%/tuần.`,
    });
  }

  if (goalType === "bulk" && Math.abs(rateKg) > 0.5) {
    warnings.push({
      level: "info",
      message: `Tốc độ tăng ${rateKg} kg/tuần khá nhanh, tỷ lệ tích mỡ có thể tăng. Lean Bulk tối ưu thường ở mức 0.15–0.35 kg/tuần.`,
    });
  }

  if (finalFatG < Math.round(latestMetric.weightKg * 0.6)) {
    warnings.push({
      level: "warning",
      message: `Chất béo (${finalFatG}g) hơi thấp so với ngưỡng tối thiểu hỗ trợ hormone (~${roundInt(
        latestMetric.weightKg * 0.6
      )}g/ngày).`,
    });
  }

  if (isOverridden) {
    warnings.push({
      level: "info",
      message: "Bạn đang dùng thông số chỉnh tay (Override) thay vì công thức tự động.",
    });
  }

  const mealSplit = (Object.keys(MEAL_TYPE_META) as MealType[]).reduce(
    (acc, key) => {
      const meta = MEAL_TYPE_META[key];
      acc[key] = {
        label: meta.label,
        pct: roundInt(meta.defaultPct * 100),
        calories: roundInt(calories * meta.defaultPct),
        proteinG: roundInt(finalProteinG * meta.defaultPct),
      };
      return acc;
    },
    {} as NutritionPlanResult["mealSplit"]
  );

  return {
    bmr,
    bmrFormula: formula,
    tdee,
    dailyDeltaKcal: calories - tdee,
    calories,
    proteinG: finalProteinG,
    carbsG: finalCarbsG,
    fatG: finalFatG,
    fiberG: finalFiberG,
    waterMl: finalWaterMl,
    proteinPct,
    carbsPct,
    fatPct,
    mealSplit,
    isOverridden,
    warnings,
  };
}
