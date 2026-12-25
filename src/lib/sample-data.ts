import { subDays, format } from "date-fns";
import { buildNutritionPlan, syncBodyComposition } from "./nutrition";
import { scoreMeal } from "./meal-scoring";
import { makeId } from "./format";
import type {
  BackupPayload,
  BodyMetricEntry,
  DailyStatus,
  FavoriteMeal,
  GoalItem,
  MealEntry,
  UserProfile,
} from "./types";

/**
 * Generates realistic Vietnamese demo data strictly when the user clicks
 * "Nạp dữ liệu mẫu (xem thử)" in Settings (or for automated screenshot QA).
 */
export function buildSampleBackup(): BackupPayload {
  const now = new Date();
  const d = (daysAgo: number) => format(subDays(now, daysAgo), "yyyy-MM-dd");

  const profile: UserProfile = {
    name: "Minh Quân",
    gender: "male",
    age: 28,
    heightCm: 173,
    activityLevel: "moderate",
    updatedAt: now.toISOString(),
  };

  const rawWeights: Array<{ daysAgo: number; w: number; bf: number; note?: string }> = [
    { daysAgo: 28, w: 74.6, bf: 20.8, note: "Bắt đầu chu kỳ giảm mỡ" },
    { daysAgo: 21, w: 74.0, bf: 20.2 },
    { daysAgo: 14, w: 73.5, bf: 19.6 },
    { daysAgo: 7, w: 73.0, bf: 19.1 },
    { daysAgo: 0, w: 72.5, bf: 18.5, note: "Đo buổi sáng sau khi thức dậy" },
  ];

  const bodyMetrics: BodyMetricEntry[] = rawWeights.map((r) => {
    const comp = syncBodyComposition({ weightKg: r.w, bodyFatPct: r.bf, changed: "bf" });
    return {
      id: makeId("bm"),
      date: d(r.daysAgo),
      weightKg: r.w,
      bodyFatPct: comp.bodyFatPct,
      fatMassKg: comp.fatMassKg,
      leanBodyMassKg: comp.leanBodyMassKg,
      note: r.note,
      createdAt: subDays(now, r.daysAgo).toISOString(),
    };
  });

  const activeGoal: GoalItem = {
    id: makeId("goal"),
    title: "Giảm mỡ xuống 15% body fat",
    type: "cut",
    targetWeightKg: 69.0,
    targetBodyFatPct: 15.0,
    weeklyRateKg: 0.45,
    targetDate: format(subDays(now, -56), "yyyy-MM-dd"),
    description: "Giữ tối đa cơ nạc, tập tạ 4 buổi/tuần + đi bộ 8.000 bước/ngày.",
    isActive: true,
    isCompleted: false,
    createdAt: subDays(now, 28).toISOString(),
  };

  const goals: GoalItem[] = [
    activeGoal,
    {
      id: makeId("goal"),
      title: "Duy trì & tăng sức bền sau Cut",
      type: "maintain",
      targetWeightKg: 69.0,
      targetBodyFatPct: 15.0,
      weeklyRateKg: 0,
      description: "Ổn định năng lượng và hiệu suất tập trước khi Lean Bulk.",
      isActive: false,
      isCompleted: false,
      createdAt: subDays(now, 27).toISOString(),
    },
    {
      id: makeId("goal"),
      title: "Tăng cơ sạch mùa tới",
      type: "bulk",
      targetWeightKg: 73.0,
      targetBodyFatPct: 16.0,
      weeklyRateKg: 0.25,
      isActive: false,
      isCompleted: false,
      createdAt: subDays(now, 26).toISOString(),
    },
  ];

  const plan = buildNutritionPlan({
    profile,
    latestMetric: bodyMetrics[bodyMetrics.length - 1],
    activeGoal,
    override: null,
  });

  const makeMeal = (params: {
    daysAgo: number;
    time: string;
    mealType: MealEntry["mealType"];
    title: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    processingLevel: MealEntry["processingLevel"];
    addedOilOrSauce?: boolean;
  }): MealEntry => {
    const score = scoreMeal({
      calories: params.calories,
      proteinG: params.proteinG,
      carbsG: params.carbsG,
      fatG: params.fatG,
      fiberG: params.fiberG,
      mealType: params.mealType,
      processingLevel: params.processingLevel,
      addedOilOrSauce: Boolean(params.addedOilOrSauce),
      plan,
      goalType: activeGoal.type,
    });
    const ts = subDays(now, params.daysAgo).toISOString();
    return {
      id: makeId("meal"),
      date: d(params.daysAgo),
      time: params.time,
      mealType: params.mealType,
      title: params.title,
      items: [
        {
          id: makeId("food"),
          name: params.title,
          amount: "1 phần chuẩn",
          calories: params.calories,
          proteinG: params.proteinG,
          carbsG: params.carbsG,
          fatG: params.fatG,
          fiberG: params.fiberG,
        },
      ],
      totalCalories: params.calories,
      totalProteinG: params.proteinG,
      totalCarbsG: params.carbsG,
      totalFatG: params.fatG,
      totalFiberG: params.fiberG,
      addedOilOrSauce: Boolean(params.addedOilOrSauce),
      processingLevel: params.processingLevel,
      aiAnalyzed: false,
      score,
      createdAt: ts,
      updatedAt: ts,
    };
  };

  const meals: MealEntry[] = [
    // Today (daysAgo: 0)
    makeMeal({
      daysAgo: 0,
      time: "07:20",
      mealType: "breakfast",
      title: "Yến mạch + 2 trứng luộc + Whey",
      calories: 440,
      proteinG: 38,
      carbsG: 44,
      fatG: 12,
      fiberG: 6,
      processingLevel: "whole",
    }),
    makeMeal({
      daysAgo: 0,
      time: "12:15",
      mealType: "lunch",
      title: "Cơm gạo lứt ức gà nướng bông cải",
      calories: 590,
      proteinG: 48,
      carbsG: 62,
      fatG: 14,
      fiberG: 8,
      processingLevel: "whole",
    }),
    makeMeal({
      daysAgo: 0,
      time: "16:00",
      mealType: "snack",
      title: "Sữa chua Hy Lạp & chuối",
      calories: 210,
      proteinG: 16,
      carbsG: 28,
      fatG: 3,
      fiberG: 3,
      processingLevel: "whole",
    }),
  ];

  // Past 13 days with realistic variation (including 1 incomplete day skipped from check-in)
  const dayTemplates = [
    [450, 35, 45, 13, 6, 620, 46, 64, 17, 7, 540, 42, 42, 18, 6, 190, 15, 22, 4, 2],
    [410, 34, 40, 11, 5, 680, 42, 72, 22, 5, 610, 36, 56, 22, 5, 240, 10, 30, 8, 2],
    [430, 36, 42, 12, 6, 580, 49, 55, 15, 8, 520, 44, 38, 16, 7, 200, 18, 20, 4, 3],
    [480, 30, 58, 14, 4, 720, 38, 82, 26, 4, 650, 32, 60, 28, 3, 280, 8, 36, 11, 1],
  ];

  const dailyStatuses: DailyStatus[] = [
    { date: d(0), isComplete: false, updatedAt: now.toISOString() },
  ];

  for (let i = 1; i <= 13; i++) {
    const t = dayTemplates[i % dayTemplates.length];
    if (i === 5) {
      // Simulate forgotten dinner so user sees incomplete-day filtering in action
      meals.push(
        makeMeal({
          daysAgo: i,
          time: "07:30",
          mealType: "breakfast",
          title: "Phở gà bỏ da",
          calories: 430,
          proteinG: 28,
          carbsG: 54,
          fatG: 10,
          fiberG: 3,
          processingLevel: "mixed",
        })
      );
      dailyStatuses.push({
        date: d(i),
        isComplete: false,
        note: "Quên ghi bữa trưa & tối",
        updatedAt: subDays(now, i).toISOString(),
      });
      continue;
    }

    meals.push(
      makeMeal({
        daysAgo: i,
        time: "07:30",
        mealType: "breakfast",
        title: i % 2 === 0 ? "Bánh mì trứng ốp la + sữa đậu nành" : "Yến mạch whey chuối",
        calories: t[0],
        proteinG: t[1],
        carbsG: t[2],
        fatG: t[3],
        fiberG: t[4],
        processingLevel: i % 2 === 0 ? "mixed" : "whole",
      }),
      makeMeal({
        daysAgo: i,
        time: "12:10",
        mealType: "lunch",
        title: i % 3 === 0 ? "Cơm sườn nướng (ít mỡ) + canh rau" : "Cơm gạo lứt ức gà áp chảo",
        calories: t[5],
        proteinG: t[6],
        carbsG: t[7],
        fatG: t[8],
        fiberG: t[9],
        processingLevel: i % 3 === 0 ? "mixed" : "whole",
        addedOilOrSauce: i % 3 === 0,
      }),
      makeMeal({
        daysAgo: i,
        time: "19:00",
        mealType: "dinner",
        title: i % 2 === 0 ? "Cá hồi áp chảo & khoai lang hấp" : "Thịt bò xào đậu cô ve & cơm",
        calories: t[10],
        proteinG: t[11],
        carbsG: t[12],
        fatG: t[13],
        fiberG: t[14],
        processingLevel: "whole",
      }),
      makeMeal({
        daysAgo: i,
        time: "16:00",
        mealType: "snack",
        title: "Sữa chua Hy Lạp & hạt hạnh nhân",
        calories: t[15],
        proteinG: t[16],
        carbsG: t[17],
        fatG: t[18],
        fiberG: t[19],
        processingLevel: "whole",
      })
    );

    dailyStatuses.push({
      date: d(i),
      isComplete: true,
      updatedAt: subDays(now, i).toISOString(),
    });
  }

  const favorites: FavoriteMeal[] = [
    {
      id: makeId("fav"),
      title: "Cơm gạo lứt ức gà nướng bông cải",
      mealType: "lunch",
      items: [
        {
          id: makeId("food"),
          name: "Ức gà nướng",
          amount: "180g",
          grams: 180,
          calories: 297,
          proteinG: 42,
          carbsG: 0,
          fatG: 6,
          fiberG: 0,
        },
        {
          id: makeId("food"),
          name: "Cơm gạo lứt",
          amount: "1 chén đầy (160g)",
          grams: 160,
          calories: 220,
          proteinG: 4,
          carbsG: 46,
          fatG: 2,
          fiberG: 3,
        },
        {
          id: makeId("food"),
          name: "Bông cải xanh hấp",
          amount: "150g",
          grams: 150,
          calories: 52,
          proteinG: 4,
          carbsG: 10,
          fatG: 0,
          fiberG: 4,
        },
      ],
      processingLevel: "whole",
      totalCalories: 569,
      totalProteinG: 50,
      totalCarbsG: 56,
      totalFatG: 8,
      totalFiberG: 7,
      useCount: 8,
      createdAt: subDays(now, 20).toISOString(),
    },
    {
      id: makeId("fav"),
      title: "Yến mạch + 1 muỗng Whey + chuối",
      mealType: "breakfast",
      items: [
        {
          id: makeId("food"),
          name: "Yến mạch cán dẹt",
          amount: "50g",
          grams: 50,
          calories: 190,
          proteinG: 6,
          carbsG: 33,
          fatG: 3.5,
          fiberG: 5,
        },
        {
          id: makeId("food"),
          name: "Whey Protein",
          amount: "1 muỗng (30g)",
          grams: 30,
          calories: 120,
          proteinG: 24,
          carbsG: 2,
          fatG: 1.5,
          fiberG: 0,
        },
        {
          id: makeId("food"),
          name: "Chuối chín",
          amount: "1 quả nhỏ",
          grams: 100,
          calories: 90,
          proteinG: 1,
          carbsG: 23,
          fatG: 0,
          fiberG: 2.5,
        },
      ],
      processingLevel: "whole",
      totalCalories: 400,
      totalProteinG: 31,
      totalCarbsG: 58,
      totalFatG: 5,
      totalFiberG: 7.5,
      useCount: 12,
      createdAt: subDays(now, 25).toISOString(),
    },
  ];

  return {
    version: 1,
    exportedAt: now.toISOString(),
    includePhotos: false,
    profile,
    settings: {
      geminiModel: "gemini-2.5-flash",
      nutritionOverride: {
        enabled: false,
        calories: 2000,
        proteinG: 140,
        carbsG: 200,
        fatG: 65,
        fiberG: 28,
        waterMl: 2500,
      },
      updatedAt: now.toISOString(),
    },
    bodyMetrics,
    goals,
    meals,
    favorites,
    dailyStatuses,
    physiqueRecords: [],
  };
}
