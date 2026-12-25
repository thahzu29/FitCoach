import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  AppSettings,
  BackupPayload,
  BodyMetricEntry,
  DailyStatus,
  FavoriteMeal,
  GoalItem,
  MealEntry,
  PhysiqueRecord,
  UserProfile,
} from "./types";

interface FitCoachDB extends DBSchema {
  meta: {
    key: string;
    value: UserProfile | AppSettings;
  };
  bodyMetrics: {
    key: string;
    value: BodyMetricEntry;
    indexes: { "by-date": string };
  };
  goals: {
    key: string;
    value: GoalItem;
  };
  meals: {
    key: string;
    value: MealEntry;
    indexes: { "by-date": string };
  };
  favorites: {
    key: string;
    value: FavoriteMeal;
  };
  dailyStatuses: {
    key: string;
    value: DailyStatus;
  };
  physiqueRecords: {
    key: string;
    value: PhysiqueRecord;
    indexes: { "by-date": string };
  };
}

const DB_NAME = "fitcoach_personal_v1";
const DB_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  geminiApiKey: "",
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
  updatedAt: new Date(0).toISOString(),
};

let dbPromise: Promise<IDBPDatabase<FitCoachDB>> | null = null;

function getDb(): Promise<IDBPDatabase<FitCoachDB>> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("IndexedDB chỉ khả dụng trên trình duyệt."));
  }
  if (!dbPromise) {
    dbPromise = openDB<FitCoachDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta");
        }
        if (!db.objectStoreNames.contains("bodyMetrics")) {
          const store = db.createObjectStore("bodyMetrics", { keyPath: "id" });
          store.createIndex("by-date", "date");
        }
        if (!db.objectStoreNames.contains("goals")) {
          db.createObjectStore("goals", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("meals")) {
          const store = db.createObjectStore("meals", { keyPath: "id" });
          store.createIndex("by-date", "date");
        }
        if (!db.objectStoreNames.contains("favorites")) {
          db.createObjectStore("favorites", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("dailyStatuses")) {
          db.createObjectStore("dailyStatuses", { keyPath: "date" });
        }
        if (!db.objectStoreNames.contains("physiqueRecords")) {
          const store = db.createObjectStore("physiqueRecords", { keyPath: "id" });
          store.createIndex("by-date", "date");
        }
      },
    });
  }
  return dbPromise;
}

export async function loadAllData() {
  const db = await getDb();
  const [
    profile,
    settings,
    bodyMetrics,
    goals,
    meals,
    favorites,
    dailyStatuses,
    physiqueRecords,
  ] = await Promise.all([
    db.get("meta", "profile") as Promise<UserProfile | undefined>,
    db.get("meta", "settings") as Promise<AppSettings | undefined>,
    db.getAll("bodyMetrics"),
    db.getAll("goals"),
    db.getAll("meals"),
    db.getAll("favorites"),
    db.getAll("dailyStatuses"),
    db.getAll("physiqueRecords"),
  ]);

  return {
    profile: profile ?? null,
    settings: settings ? { ...DEFAULT_SETTINGS, ...settings } : DEFAULT_SETTINGS,
    bodyMetrics: bodyMetrics.sort((a, b) =>
      b.date === a.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
    ),
    goals: goals.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    meals: meals.sort((a, b) =>
      b.date === a.date ? b.time.localeCompare(a.time) : b.date.localeCompare(a.date)
    ),
    favorites: favorites.sort((a, b) => b.useCount - a.useCount),
    dailyStatuses,
    physiqueRecords: physiqueRecords.sort((a, b) =>
      b.date === a.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
    ),
  };
}

export async function putProfile(profile: UserProfile) {
  const db = await getDb();
  await db.put("meta", profile, "profile");
}

export async function putSettings(settings: AppSettings) {
  const db = await getDb();
  await db.put("meta", settings, "settings");
}

export async function putBodyMetric(entry: BodyMetricEntry) {
  const db = await getDb();
  await db.put("bodyMetrics", entry);
}

export async function deleteBodyMetric(id: string) {
  const db = await getDb();
  await db.delete("bodyMetrics", id);
}

export async function putGoal(goal: GoalItem) {
  const db = await getDb();
  await db.put("goals", goal);
}

export async function deleteGoal(id: string) {
  const db = await getDb();
  await db.delete("goals", id);
}

export async function putMeal(meal: MealEntry) {
  const db = await getDb();
  await db.put("meals", meal);
}

export async function deleteMeal(id: string) {
  const db = await getDb();
  await db.delete("meals", id);
}

export async function putFavorite(fav: FavoriteMeal) {
  const db = await getDb();
  await db.put("favorites", fav);
}

export async function deleteFavorite(id: string) {
  const db = await getDb();
  await db.delete("favorites", id);
}

export async function putDailyStatus(status: DailyStatus) {
  const db = await getDb();
  await db.put("dailyStatuses", status);
}

export async function putPhysiqueRecord(record: PhysiqueRecord) {
  const db = await getDb();
  await db.put("physiqueRecords", record);
}

export async function deletePhysiqueRecord(id: string) {
  const db = await getDb();
  await db.delete("physiqueRecords", id);
}

export async function exportBackup(includePhotos: boolean): Promise<BackupPayload> {
  const data = await loadAllData();
  const { geminiApiKey: _omitKey, ...safeSettings } = data.settings;
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    includePhotos,
    profile: data.profile,
    settings: safeSettings,
    bodyMetrics: data.bodyMetrics,
    goals: data.goals,
    meals: includePhotos
      ? data.meals
      : data.meals.map((m) => ({ ...m, photoDataUrl: undefined })),
    favorites: data.favorites,
    dailyStatuses: data.dailyStatuses,
    physiqueRecords: includePhotos
      ? data.physiqueRecords
      : data.physiqueRecords.map((r) => ({
          ...r,
          frontPhotoDataUrl: undefined,
          sidePhotoDataUrl: undefined,
          backPhotoDataUrl: undefined,
        })),
  };
}

export async function importBackup(payload: BackupPayload) {
  if (!payload || payload.version !== 1) {
    throw new Error("File sao lưu không đúng định dạng FitCoach V1.");
  }
  const db = await getDb();
  const existingSettings = (await db.get("meta", "settings")) as AppSettings | undefined;

  const tx = db.transaction(
    ["meta", "bodyMetrics", "goals", "meals", "favorites", "dailyStatuses", "physiqueRecords"],
    "readwrite"
  );

  await Promise.all([
    tx.objectStore("bodyMetrics").clear(),
    tx.objectStore("goals").clear(),
    tx.objectStore("meals").clear(),
    tx.objectStore("favorites").clear(),
    tx.objectStore("dailyStatuses").clear(),
    tx.objectStore("physiqueRecords").clear(),
  ]);

  if (payload.profile) {
    await tx.objectStore("meta").put(payload.profile, "profile");
  }
  if (payload.settings) {
    await tx.objectStore("meta").put(
      {
        ...DEFAULT_SETTINGS,
        ...payload.settings,
        // Preserve existing local Gemini API key so backup files never leak secrets
        geminiApiKey: existingSettings?.geminiApiKey ?? "",
      },
      "settings"
    );
  }

  for (const item of payload.bodyMetrics ?? []) await tx.objectStore("bodyMetrics").put(item);
  for (const item of payload.goals ?? []) await tx.objectStore("goals").put(item);
  for (const item of payload.meals ?? []) await tx.objectStore("meals").put(item);
  for (const item of payload.favorites ?? []) await tx.objectStore("favorites").put(item);
  for (const item of payload.dailyStatuses ?? []) await tx.objectStore("dailyStatuses").put(item);
  for (const item of payload.physiqueRecords ?? []) await tx.objectStore("physiqueRecords").put(item);

  await tx.done;
}

export async function clearAllData() {
  const db = await getDb();
  const tx = db.transaction(
    ["meta", "bodyMetrics", "goals", "meals", "favorites", "dailyStatuses", "physiqueRecords"],
    "readwrite"
  );
  await Promise.all([
    tx.objectStore("meta").clear(),
    tx.objectStore("bodyMetrics").clear(),
    tx.objectStore("goals").clear(),
    tx.objectStore("meals").clear(),
    tx.objectStore("favorites").clear(),
    tx.objectStore("dailyStatuses").clear(),
    tx.objectStore("physiqueRecords").clear(),
  ]);
  await tx.done;
}
