"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  clearAllData,
  DEFAULT_SETTINGS,
  deleteBodyMetric,
  deleteFavorite,
  deleteGoal,
  deleteMeal,
  deletePhysiqueRecord,
  importBackup,
  loadAllData,
  putBodyMetric,
  putDailyStatus,
  putFavorite,
  putGoal,
  putMeal,
  putPhysiqueRecord,
  putProfile,
  putSettings,
} from "@/lib/db";
import { buildNutritionPlan } from "@/lib/nutrition";
import { scoreMeal } from "@/lib/meal-scoring";
import type {
  AppSettings,
  BackupPayload,
  BodyMetricEntry,
  DailyStatus,
  FavoriteMeal,
  GoalItem,
  MealEntry,
  NutritionPlanResult,
  PhysiqueRecord,
  UserProfile,
} from "@/lib/types";

interface AppContextValue {
  ready: boolean;
  profile: UserProfile | null;
  settings: AppSettings;
  bodyMetrics: BodyMetricEntry[];
  latestMetric: BodyMetricEntry | null;
  goals: GoalItem[];
  activeGoal: GoalItem | null;
  plan: NutritionPlanResult | null;
  meals: MealEntry[];
  favorites: FavoriteMeal[];
  dailyStatuses: Record<string, DailyStatus>;
  physiqueRecords: PhysiqueRecord[];
  refresh: () => Promise<void>;
  saveProfile: (profile: UserProfile) => Promise<void>;
  saveSettings: (settings: AppSettings) => Promise<void>;
  saveBodyMetric: (entry: BodyMetricEntry) => Promise<void>;
  removeBodyMetric: (id: string) => Promise<void>;
  saveGoal: (goal: GoalItem) => Promise<void>;
  activateGoal: (id: string) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;
  saveMeal: (meal: MealEntry) => Promise<void>;
  removeMeal: (id: string) => Promise<void>;
  saveFavorite: (fav: FavoriteMeal) => Promise<void>;
  removeFavorite: (id: string) => Promise<void>;
  toggleDayComplete: (date: string, isComplete: boolean, note?: string) => Promise<void>;
  savePhysiqueRecord: (record: PhysiqueRecord) => Promise<void>;
  removePhysiqueRecord: (id: string) => Promise<void>;
  restoreFromBackup: (payload: BackupPayload) => Promise<void>;
  wipeAllData: () => Promise<void>;
  rescoreMealForCurrentGoal: (meal: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    mealType: MealEntry["mealType"];
    processingLevel: MealEntry["processingLevel"];
    addedOilOrSauce: boolean;
  }) => MealEntry["score"];
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetricEntry[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [meals, setMeals] = useState<MealEntry[]>([]);
  const [favorites, setFavorites] = useState<FavoriteMeal[]>([]);
  const [dailyStatusList, setDailyStatusList] = useState<DailyStatus[]>([]);
  const [physiqueRecords, setPhysiqueRecords] = useState<PhysiqueRecord[]>([]);

  const refresh = useCallback(async () => {
    const data = await loadAllData();
    setProfile(data.profile);
    setSettings(data.settings);
    setBodyMetrics(data.bodyMetrics);
    setGoals(data.goals);
    setMeals(data.meals);
    setFavorites(data.favorites);
    setDailyStatusList(data.dailyStatuses);
    setPhysiqueRecords(data.physiqueRecords);
    setReady(true);
  }, []);

  useEffect(() => {
    refresh().catch((err) => {
      console.error("Failed to load IndexedDB:", err);
      setReady(true);
    });
  }, [refresh]);

  const latestMetric = useMemo(() => bodyMetrics[0] ?? null, [bodyMetrics]);

  const activeGoal = useMemo(
    () => goals.find((g) => g.isActive && !g.isCompleted) ?? goals[0] ?? null,
    [goals]
  );

  const plan = useMemo(
    () =>
      buildNutritionPlan({
        profile,
        latestMetric,
        activeGoal,
        override: settings.nutritionOverride,
      }),
    [profile, latestMetric, activeGoal, settings.nutritionOverride]
  );

  const dailyStatuses = useMemo(() => {
    const map: Record<string, DailyStatus> = {};
    for (const s of dailyStatusList) {
      map[s.date] = s;
    }
    return map;
  }, [dailyStatusList]);

  const rescoreMealForCurrentGoal = useCallback(
    (meal: {
      calories: number;
      proteinG: number;
      carbsG: number;
      fatG: number;
      fiberG: number;
      mealType: MealEntry["mealType"];
      processingLevel: MealEntry["processingLevel"];
      addedOilOrSauce: boolean;
    }) =>
      scoreMeal({
        ...meal,
        plan,
        goalType: activeGoal?.type ?? "maintain",
      }),
    [plan, activeGoal]
  );

  const saveProfile = useCallback(
    async (next: UserProfile) => {
      await putProfile(next);
      setProfile(next);
    },
    []
  );

  const saveSettings = useCallback(async (next: AppSettings) => {
    await putSettings(next);
    setSettings(next);
  }, []);

  const saveBodyMetric = useCallback(
    async (entry: BodyMetricEntry) => {
      await putBodyMetric(entry);
      await refresh();
    },
    [refresh]
  );

  const removeBodyMetric = useCallback(
    async (id: string) => {
      await deleteBodyMetric(id);
      await refresh();
    },
    [refresh]
  );

  const saveGoal = useCallback(
    async (goal: GoalItem) => {
      if (goal.isActive) {
        const currentAll = goals.filter((g) => g.id !== goal.id && g.isActive);
        for (const other of currentAll) {
          await putGoal({ ...other, isActive: false });
        }
      }
      await putGoal(goal);
      await refresh();
    },
    [goals, refresh]
  );

  const activateGoal = useCallback(
    async (id: string) => {
      for (const g of goals) {
        const shouldActive = g.id === id;
        if (g.isActive !== shouldActive) {
          await putGoal({ ...g, isActive: shouldActive });
        }
      }
      await refresh();
    },
    [goals, refresh]
  );

  const removeGoal = useCallback(
    async (id: string) => {
      await deleteGoal(id);
      await refresh();
    },
    [refresh]
  );

  const saveMeal = useCallback(
    async (meal: MealEntry) => {
      await putMeal(meal);
      await refresh();
    },
    [refresh]
  );

  const removeMeal = useCallback(
    async (id: string) => {
      await deleteMeal(id);
      await refresh();
    },
    [refresh]
  );

  const saveFavorite = useCallback(
    async (fav: FavoriteMeal) => {
      await putFavorite(fav);
      await refresh();
    },
    [refresh]
  );

  const removeFavorite = useCallback(
    async (id: string) => {
      await deleteFavorite(id);
      await refresh();
    },
    [refresh]
  );

  const toggleDayComplete = useCallback(
    async (date: string, isComplete: boolean, note?: string) => {
      const next: DailyStatus = {
        date,
        isComplete,
        note,
        updatedAt: new Date().toISOString(),
      };
      await putDailyStatus(next);
      await refresh();
    },
    [refresh]
  );

  const savePhysiqueRecord = useCallback(
    async (record: PhysiqueRecord) => {
      await putPhysiqueRecord(record);
      await refresh();
    },
    [refresh]
  );

  const removePhysiqueRecord = useCallback(
    async (id: string) => {
      await deletePhysiqueRecord(id);
      await refresh();
    },
    [refresh]
  );

  const restoreFromBackup = useCallback(
    async (payload: BackupPayload) => {
      await importBackup(payload);
      await refresh();
    },
    [refresh]
  );

  const wipeAllData = useCallback(async () => {
    await clearAllData();
    await refresh();
  }, [refresh]);

  const value: AppContextValue = {
    ready,
    profile,
    settings,
    bodyMetrics,
    latestMetric,
    goals,
    activeGoal,
    plan,
    meals,
    favorites,
    dailyStatuses,
    physiqueRecords,
    refresh,
    saveProfile,
    saveSettings,
    saveBodyMetric,
    removeBodyMetric,
    saveGoal,
    activateGoal,
    removeGoal,
    saveMeal,
    removeMeal,
    saveFavorite,
    removeFavorite,
    toggleDayComplete,
    savePhysiqueRecord,
    removePhysiqueRecord,
    restoreFromBackup,
    wipeAllData,
    rescoreMealForCurrentGoal,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
