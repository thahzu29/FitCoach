"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { addDays, parseISO, format } from "date-fns";
import {
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Edit3,
  ImagePlus,
  PenLine,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { ScoreBadge } from "@/components/SharedWidgets";
import { analyzeMealPhotoWithGemini } from "@/lib/gemini";
import { compressImageFile } from "@/lib/image";
import { MEAL_TYPE_META } from "@/lib/nutrition";
import {
  formatNumber,
  formatSigned,
  formatViDateLong,
  makeId,
  nowTimeHHmm,
  todayISO,
} from "@/lib/format";
import type {
  FavoriteMeal,
  MealEntry,
  MealFoodItem,
  MealType,
} from "@/lib/types";

function emptyItem(): MealFoodItem {
  return {
    id: makeId("food"),
    name: "",
    amount: "1 phần",
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };
}

function MealsContent() {
  const searchParams = useSearchParams();
  const {
    settings,
    plan,
    meals,
    favorites,
    dailyStatuses,
    saveMeal,
    removeMeal,
    saveFavorite,
    removeFavorite,
    toggleDayComplete,
    rescoreMealForCurrentGoal,
  } = useApp();

  const [selectedDate, setSelectedDate] = useState(
    searchParams.get("date") || todayISO()
  );
  const [editorMode, setEditorMode] = useState<null | "camera" | "manual" | "favorite">(null);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);

  // Draft meal state
  const [dTitle, setDTitle] = useState("");
  const [dMealType, setDMealType] = useState<MealType>("lunch");
  const [dTime, setDTime] = useState(nowTimeHHmm());
  const [dPhoto, setDPhoto] = useState<string | undefined>(undefined);
  const [dHint, setDHint] = useState("");
  const [dItems, setDItems] = useState<MealFoodItem[]>([emptyItem()]);
  const [dProcessing, setDProcessing] = useState<"whole" | "mixed" | "processed">("whole");
  const [dOilAdded, setDOilAdded] = useState(false);
  const [dSaveAsFav, setDSaveAsFav] = useState(false);
  const [dAiAnalyzed, setDAiAnalyzed] = useState(false);
  const [dAiNotes, setDAiNotes] = useState<string | undefined>(undefined);
  const [analyzing, setAnalyzing] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err" | "info"; text: string } | null>(null);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const m = searchParams.get("mode");
    if (m === "camera" || m === "manual") {
      openNewEditor(m);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dayMeals = useMemo(
    () =>
      meals
        .filter((m) => m.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [meals, selectedDate]
  );

  const dayStatus = dailyStatuses[selectedDate];

  const dayTotals = useMemo(
    () =>
      dayMeals.reduce(
        (acc, m) => ({
          kcal: acc.kcal + m.totalCalories,
          protein: acc.protein + m.totalProteinG,
          carbs: acc.carbs + m.totalCarbsG,
          fat: acc.fat + m.totalFatG,
          fiber: acc.fiber + m.totalFiberG,
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
      ),
    [dayMeals]
  );

  const draftTotals = useMemo(() => {
    const base = dItems.reduce(
      (acc, it) => ({
        calories: acc.calories + (Number(it.calories) || 0),
        proteinG: acc.proteinG + (Number(it.proteinG) || 0),
        carbsG: acc.carbsG + (Number(it.carbsG) || 0),
        fatG: acc.fatG + (Number(it.fatG) || 0),
        fiberG: acc.fiberG + (Number(it.fiberG) || 0),
      }),
      { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
    );
    // Optional +1 tbsp hidden cooking oil/sauce adjustment
    if (dOilAdded) {
      base.calories += 100;
      base.fatG += 11;
    }
    return {
      calories: Math.round(base.calories),
      proteinG: Math.round(base.proteinG * 10) / 10,
      carbsG: Math.round(base.carbsG * 10) / 10,
      fatG: Math.round(base.fatG * 10) / 10,
      fiberG: Math.round(base.fiberG * 10) / 10,
    };
  }, [dItems, dOilAdded]);

  const liveScore = useMemo(
    () =>
      rescoreMealForCurrentGoal({
        ...draftTotals,
        mealType: dMealType,
        processingLevel: dProcessing,
        addedOilOrSauce: dOilAdded,
      }),
    [draftTotals, dMealType, dProcessing, dOilAdded, rescoreMealForCurrentGoal]
  );

  const shiftDay = (delta: number) => {
    const next = format(addDays(parseISO(selectedDate), delta), "yyyy-MM-dd");
    setSelectedDate(next);
  };

  const resetDraft = () => {
    setEditingMealId(null);
    setDTitle("");
    setDMealType("lunch");
    setDTime(nowTimeHHmm());
    setDPhoto(undefined);
    setDHint("");
    setDItems([emptyItem()]);
    setDProcessing("whole");
    setDOilAdded(false);
    setDSaveAsFav(false);
    setDAiAnalyzed(false);
    setDAiNotes(undefined);
    setNotice(null);
  };

  const openNewEditor = (mode: "camera" | "manual" | "favorite") => {
    resetDraft();
    setEditorMode(mode);
  };

  const openEditMeal = (meal: MealEntry) => {
    setEditingMealId(meal.id);
    setDTitle(meal.title);
    setDMealType(meal.mealType);
    setDTime(meal.time);
    setDPhoto(meal.photoDataUrl);
    setDHint("");
    setDItems(meal.items.length > 0 ? meal.items : [emptyItem()]);
    setDProcessing(meal.processingLevel);
    setDOilAdded(meal.addedOilOrSauce);
    setDSaveAsFav(false);
    setDAiAnalyzed(meal.aiAnalyzed);
    setDAiNotes(meal.aiNotes);
    setNotice(null);
    setEditorMode("manual");
  };

  const handlePhotoFile = async (file: File) => {
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.78,
      });
      setDPhoto(compressed);
      setNotice(null);
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Không thể nén ảnh bữa ăn.",
      });
    }
  };

  const handleRunAiAnalysis = async () => {
    if (!dPhoto) {
      setNotice({ type: "err", text: "Vui lòng chụp hoặc chọn ảnh bữa ăn trước." });
      return;
    }
    if (!settings.geminiApiKey.trim()) {
      setNotice({
        type: "info",
        text: "Chưa cấu hình Gemini API Key trong Cài đặt. Bạn có thể tự nhập số liệu bản nháp ngay bên dưới hoặc thêm API Key để nhận diện tự động.",
      });
      return;
    }
    setAnalyzing(true);
    setNotice(null);
    try {
      const result = await analyzeMealPhotoWithGemini({
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel,
        photoDataUrl: dPhoto,
        hintText: dHint.trim() || undefined,
      });
      setDTitle(result.title);
      setDItems(result.items);
      setDProcessing(result.processingLevel);
      setDOilAdded(result.addedOilOrSauceHint);
      setDAiAnalyzed(true);
      setDAiNotes(result.notes);
      setNotice({
        type: "ok",
        text: "Đã phân tích bản nháp! Vui lòng kiểm tra lại gram & dầu/sốt rồi nhấn Lưu.",
      });
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Phân tích ảnh thất bại.",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const updateItem = (id: string, patch: Partial<MealFoodItem>) => {
    setDItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanItems = dItems.filter((it) => it.name.trim() || it.calories > 0);
    if (cleanItems.length === 0 || draftTotals.calories <= 0) {
      setNotice({ type: "err", text: "Vui lòng nhập ít nhất 1 món có calo > 0." });
      return;
    }

    const title = dTitle.trim() || cleanItems[0].name || MEAL_TYPE_META[dMealType].label;
    const nowIso = new Date().toISOString();
    const entry: MealEntry = {
      id: editingMealId ?? makeId("meal"),
      date: selectedDate,
      time: dTime || nowTimeHHmm(),
      mealType: dMealType,
      title,
      photoDataUrl: dPhoto,
      items: cleanItems,
      totalCalories: draftTotals.calories,
      totalProteinG: draftTotals.proteinG,
      totalCarbsG: draftTotals.carbsG,
      totalFatG: draftTotals.fatG,
      totalFiberG: draftTotals.fiberG,
      addedOilOrSauce: dOilAdded,
      processingLevel: dProcessing,
      aiAnalyzed: dAiAnalyzed,
      aiNotes: dAiNotes,
      score: liveScore,
      createdAt: editingMealId
        ? meals.find((m) => m.id === editingMealId)?.createdAt ?? nowIso
        : nowIso,
      updatedAt: nowIso,
    };

    await saveMeal(entry);

    if (dSaveAsFav) {
      const fav: FavoriteMeal = {
        id: makeId("fav"),
        title,
        mealType: dMealType,
        items: cleanItems,
        processingLevel: dProcessing,
        totalCalories: draftTotals.calories,
        totalProteinG: draftTotals.proteinG,
        totalCarbsG: draftTotals.carbsG,
        totalFatG: draftTotals.fatG,
        totalFiberG: draftTotals.fiberG,
        useCount: 1,
        createdAt: nowIso,
      };
      await saveFavorite(fav);
    }

    setEditorMode(null);
    resetDraft();
    setNotice({
      type: "ok",
      text: editingMealId ? "Đã cập nhật bữa ăn." : "Đã lưu bữa ăn vào nhật ký!",
    });
  };

  const handleLogFavorite = async (fav: FavoriteMeal) => {
    const score = rescoreMealForCurrentGoal({
      calories: fav.totalCalories,
      proteinG: fav.totalProteinG,
      carbsG: fav.totalCarbsG,
      fatG: fav.totalFatG,
      fiberG: fav.totalFiberG,
      mealType: fav.mealType,
      processingLevel: fav.processingLevel,
      addedOilOrSauce: false,
    });
    const nowIso = new Date().toISOString();
    await saveMeal({
      id: makeId("meal"),
      date: selectedDate,
      time: nowTimeHHmm(),
      mealType: fav.mealType,
      title: fav.title,
      items: fav.items.map((it) => ({ ...it, id: makeId("food") })),
      totalCalories: fav.totalCalories,
      totalProteinG: fav.totalProteinG,
      totalCarbsG: fav.totalCarbsG,
      totalFatG: fav.totalFatG,
      totalFiberG: fav.totalFiberG,
      addedOilOrSauce: false,
      processingLevel: fav.processingLevel,
      aiAnalyzed: false,
      score,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    await saveFavorite({ ...fav, useCount: fav.useCount + 1 });
    setEditorMode(null);
    setNotice({ type: "ok", text: `Đã ghi nhanh "${fav.title}".` });
  };

  const diffVsTdee = plan ? Math.round(dayTotals.kcal - plan.tdee) : null;
  const diffVsTarget = plan ? Math.round(dayTotals.kcal - plan.calories) : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211d] tracking-tight">
          Bữa ăn & Chấm điểm
        </h1>
        <p className="text-xs sm:text-sm text-[#5a6a63] mt-0.5">
          Chụp ảnh AI, nhập tay/món quen và theo dõi thâm hụt calo từng ngày.
        </p>
      </div>

      {/* Date Switcher */}
      <div className="card p-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => shiftDay(-1)}
          aria-label="Ngày trước"
          className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#eef2ec] cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 min-w-0">
          <span className="font-bold text-sm text-[#16211d] truncate">
            {formatViDateLong(selectedDate)}
          </span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Chọn ngày"
            className="text-[11px] border border-[#d5ddd3] rounded-lg px-2 py-0.5 bg-white text-[#4a5a53]"
          />
        </div>
        <button
          type="button"
          onClick={() => shiftDay(1)}
          aria-label="Ngày sau"
          className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#eef2ec] cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {notice && !editorMode && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : notice.type === "info"
              ? "bg-sky-50 border-sky-200 text-sky-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Daily Calorie Balance + Complete Toggle */}
      <section className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#5a6a63]">Tổng năng lượng ngày</div>
            <div className="text-2xl font-extrabold tabular-nums text-[#16211d]">
              {formatNumber(dayTotals.kcal)}{" "}
              <span className="text-sm font-medium text-[#5a6a63]">
                {plan ? `/ ${formatNumber(plan.calories)} kcal` : "kcal"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleDayComplete(selectedDate, !dayStatus?.isComplete)}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              dayStatus?.isComplete
                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                : "bg-white text-[#5a6a63] border-[#d5ddd3] hover:bg-[#eef2ec]"
            }`}
          >
            {dayStatus?.isComplete ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <Circle className="w-4 h-4 text-[#9aa8a1]" />
            )}
            <span>{dayStatus?.isComplete ? "Đã ghi đủ ngày" : "Đánh dấu đủ ngày"}</span>
          </button>
        </div>

        {plan && diffVsTdee !== null && diffVsTarget !== null && (
          <div className="grid grid-cols-2 gap-2.5">
            <div
              className={`rounded-xl px-3 py-2 border text-xs ${
                diffVsTdee <= 0
                  ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                  : "bg-orange-50/70 border-orange-200 text-orange-800"
              }`}
            >
              <div className="font-medium opacity-80">
                So với TDEE ({formatNumber(plan.tdee)})
              </div>
              <div className="font-extrabold text-sm tabular-nums mt-0.5">
                {formatSigned(diffVsTdee, "kcal")}{" "}
                <span className="text-[11px] font-semibold">
                  ({diffVsTdee <= 0 ? "thâm hụt" : "dư thừa"})
                </span>
              </div>
            </div>
            <div
              className={`rounded-xl px-3 py-2 border text-xs ${
                Math.abs(diffVsTarget) <= 100
                  ? "bg-teal-50/70 border-teal-200 text-teal-800"
                  : diffVsTarget > 100
                  ? "bg-amber-50/70 border-amber-200 text-amber-800"
                  : "bg-sky-50/70 border-sky-200 text-sky-800"
              }`}
            >
              <div className="font-medium opacity-80">
                So với Mục tiêu ({formatNumber(plan.calories)})
              </div>
              <div className="font-extrabold text-sm tabular-nums mt-0.5">
                {formatSigned(diffVsTarget, "kcal")}
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3 text-xs text-[#4d5d56]">
          <span>Đạm: <strong className="text-sky-700">{Math.round(dayTotals.protein)}g</strong></span>
          <span>Carb: <strong className="text-amber-700">{Math.round(dayTotals.carbs)}g</strong></span>
          <span>Fat: <strong className="text-rose-700">{Math.round(dayTotals.fat)}g</strong></span>
          <span>Xơ: <strong>{Math.round(dayTotals.fiber)}g</strong></span>
        </div>
      </section>

      {/* Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => openNewEditor("camera")}
          className="btn-primary text-xs px-2 flex-col sm:flex-row min-h-[54px] sm:min-h-[44px] gap-1 sm:gap-1.5"
        >
          <Camera className="w-4 h-4" />
          <span>Chụp ảnh AI</span>
        </button>
        <button
          type="button"
          onClick={() => openNewEditor("manual")}
          className="btn-secondary text-xs px-2 flex-col sm:flex-row min-h-[54px] sm:min-h-[44px] gap-1 sm:gap-1.5"
        >
          <PenLine className="w-4 h-4" />
          <span>Nhập tay</span>
        </button>
        <button
          type="button"
          onClick={() => openNewEditor("favorite")}
          className="btn-secondary text-xs px-2 flex-col sm:flex-row min-h-[54px] sm:min-h-[44px] gap-1 sm:gap-1.5"
        >
          <Bookmark className="w-4 h-4" />
          <span>Món quen ({favorites.length})</span>
        </button>
      </div>

      {/* Editor Panel */}
      {editorMode === "favorite" && (
        <section className="card p-4 space-y-3 border-teal-300">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Ghi nhanh từ món quen thuộc
            </h2>
            <button
              type="button"
              onClick={() => setEditorMode(null)}
              aria-label="Đóng"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#eef2ec] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {favorites.length === 0 ? (
            <p className="text-xs text-[#6d7d76] text-center py-4">
              Chưa có món quen nào. Khi thêm bữa ăn, tick &ldquo;Lưu làm món quen thuộc&rdquo; để dùng lại 1 chạm!
            </p>
          ) : (
            <div className="divide-y divide-[#eef2ec]">
              {favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[#16211d] truncate">
                      {fav.title}
                    </div>
                    <div className="text-xs text-[#5a6a63] tabular-nums">
                      {fav.totalCalories} kcal · P {fav.totalProteinG}g · C {fav.totalCarbsG}g · F {fav.totalFatG}g
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLogFavorite(fav)}
                      className="min-h-[34px] px-3 rounded-lg bg-teal-700 text-white text-xs font-bold cursor-pointer"
                    >
                      + Ghi
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFavorite(fav.id)}
                      aria-label="Xóa món quen"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8fa098] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {(editorMode === "camera" || editorMode === "manual") && (
        <form
          onSubmit={handleSaveDraft}
          className="card p-4 sm:p-5 space-y-4 border-teal-400 ring-1 ring-teal-500/15"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              {editingMealId
                ? "Sửa bữa ăn"
                : editorMode === "camera"
                ? "Phân tích ảnh bữa ăn (Bản nháp)"
                : "Nhập bữa ăn thủ công"}
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditorMode(null);
                resetDraft();
              }}
              aria-label="Đóng"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#eef2ec] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {notice && (
            <div
              className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                notice.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : notice.type === "info"
                  ? "bg-sky-50 border-sky-200 text-sky-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {notice.text}{" "}
              {notice.type === "info" && (
                <Link href="/settings" className="underline font-bold">
                  Mở Cài đặt
                </Link>
              )}
            </div>
          )}

          {/* Photo capture / preview block */}
          {(editorMode === "camera" || dPhoto) && (
            <div className="space-y-2.5 rounded-xl bg-[#f5f7f3] p-3 border border-[#e3e8df]">
              {dPhoto ? (
                <div className="relative rounded-xl overflow-hidden max-h-60 flex items-center justify-center bg-black/5">
                  <img
                    src={dPhoto}
                    alt="Ảnh bữa ăn"
                    className="w-full max-h-60 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setDPhoto(undefined)}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Xóa ảnh"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => cameraRef.current?.click()}
                    className="min-h-[84px] rounded-xl border-2 border-dashed border-teal-300 bg-white flex flex-col items-center justify-center gap-1 text-teal-800 font-bold text-xs cursor-pointer"
                  >
                    <Camera className="w-6 h-6" />
                    <span>Chụp trực tiếp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryRef.current?.click()}
                    className="min-h-[84px] rounded-xl border-2 border-dashed border-[#cbd5c9] bg-white flex flex-col items-center justify-center gap-1 text-[#33423b] font-bold text-xs cursor-pointer"
                  >
                    <ImagePlus className="w-6 h-6" />
                    <span>Chọn từ thư viện</span>
                  </button>
                </div>
              )}

              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePhotoFile(f);
                  e.target.value = "";
                }}
              />
              <input
                ref={galleryRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePhotoFile(f);
                  e.target.value = "";
                }}
              />

              {dPhoto && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={dHint}
                    onChange={(e) => setDHint(e.target.value)}
                    placeholder="Gợi ý thêm (vd: 1 chén cơm gạo lứt, ức gà không da)"
                    className="input-field min-h-[40px] text-xs"
                  />
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={handleRunAiAnalysis}
                    className="btn-primary w-full text-xs"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {analyzing ? "Đang nhận diện món ăn..." : "Phân tích dinh dưỡng bằng Gemini AI"}
                    </span>
                  </button>
                </div>
              )}
              {dAiNotes && (
                <p className="text-[11px] text-teal-900 bg-teal-50 rounded-lg px-2.5 py-2 border border-teal-200">
                  <strong>Ghi chú AI:</strong> {dAiNotes}
                </p>
              )}
            </div>
          )}

          {/* Meal Meta */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="sm:col-span-1">
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Loại bữa
              </label>
              <select
                value={dMealType}
                onChange={(e) => setDMealType(e.target.value as MealType)}
                className="input-field"
              >
                {(Object.keys(MEAL_TYPE_META) as MealType[]).map((k) => (
                  <option key={k} value={k}>
                    {MEAL_TYPE_META[k].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Giờ ăn
              </label>
              <input
                type="time"
                value={dTime}
                onChange={(e) => setDTime(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Độ chế biến
              </label>
              <select
                value={dProcessing}
                onChange={(e) =>
                  setDProcessing(e.target.value as "whole" | "mixed" | "processed")
                }
                className="input-field"
              >
                <option value="whole">Nguyên bản / ít chế biến</option>
                <option value="mixed">Hỗn hợp (quán ăn)</option>
                <option value="processed">Chế biến sẵn / chiên rán</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#33423b] block mb-1">
              Tên bữa ăn *
            </label>
            <input
              type="text"
              value={dTitle}
              onChange={(e) => setDTitle(e.target.value)}
              placeholder="vd: Cơm ức gà nướng bông cải"
              className="input-field"
            />
          </div>

          {/* Editable Food Items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#33423b]">
                Chi tiết từng món (chỉnh lại nếu sai số)
              </span>
              <button
                type="button"
                onClick={() => setDItems((prev) => [...prev, emptyItem()])}
                className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm món
              </button>
            </div>

            {dItems.map((it, idx) => (
              <div
                key={it.id}
                className="rounded-xl bg-[#f8faf7] border border-[#e3e8df] p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={it.name}
                    onChange={(e) => updateItem(it.id, { name: e.target.value })}
                    placeholder={`Tên món ${idx + 1} (vd: Ức gà nướng)`}
                    className="input-field min-h-[38px] text-xs flex-1 min-w-0"
                  />
                  <input
                    type="text"
                    value={it.amount}
                    onChange={(e) => updateItem(it.id, { amount: e.target.value })}
                    placeholder="150g"
                    className="input-field min-h-[38px] text-xs w-24 shrink-0"
                  />
                  {dItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDItems((prev) => prev.filter((x) => x.id !== it.id))
                      }
                      aria-label="Xóa món"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8fa098] hover:text-rose-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { key: "calories", label: "Kcal" },
                    { key: "proteinG", label: "Đạm" },
                    { key: "carbsG", label: "Carb" },
                    { key: "fatG", label: "Fat" },
                    { key: "fiberG", label: "Xơ" },
                  ].map((field) => (
                    <div key={field.key}>
                      <label className="text-[10px] font-semibold text-[#5a6a63] block mb-0.5">
                        {field.label}
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0"
                        value={String(it[field.key as keyof MealFoodItem] ?? 0)}
                        onChange={(e) =>
                          updateItem(it.id, {
                            [field.key]: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full min-h-[36px] rounded-lg border border-[#d5ddd3] bg-white px-2 text-xs font-semibold tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Oil/sauce toggle + Save as favorite */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-[#33423b] cursor-pointer">
              <input
                type="checkbox"
                checked={dOilAdded}
                onChange={(e) => setDOilAdded(e.target.checked)}
                className="w-4 h-4 accent-teal-700"
              />
              Cộng dầu mỡ / sốt ẩn (+100 kcal, +11g béo)
            </label>
            {!editingMealId && (
              <label className="inline-flex items-center gap-2 font-semibold text-[#33423b] cursor-pointer">
                <input
                  type="checkbox"
                  checked={dSaveAsFav}
                  onChange={(e) => setDSaveAsFav(e.target.checked)}
                  className="w-4 h-4 accent-teal-700"
                />
                Lưu làm món quen thuộc
              </label>
            )}
          </div>

          {/* Live Score Preview */}
          <div className="rounded-xl bg-[#f5f7f3] border border-[#e3e8df] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ScoreBadge score={liveScore.total} grade={liveScore.grade} size="lg" />
              <div className="text-right text-xs tabular-nums">
                <div className="font-extrabold text-sm text-[#16211d]">
                  {formatNumber(draftTotals.calories)} kcal
                </div>
                <div className="text-[#5a6a63]">
                  P {draftTotals.proteinG}g · C {draftTotals.carbsG}g · F {draftTotals.fatG}g · Xơ {draftTotals.fiberG}g
                </div>
              </div>
            </div>
            <p className="text-xs text-[#33423b]">{liveScore.tip}</p>
          </div>

          <button type="submit" className="btn-primary w-full">
            <Check className="w-4 h-4" />
            <span>{editingMealId ? "Cập nhật bữa ăn" : "Lưu bữa ăn vào lịch sử"}</span>
          </button>
        </form>
      )}

      {/* Daily Meal History List */}
      <section className="space-y-2.5">
        <h2 className="font-bold text-[15px] text-[#16211d]">
          Nhật ký ngày ({dayMeals.length} bữa)
        </h2>

        {dayMeals.length === 0 ? (
          <div className="card p-6 text-center text-sm text-[#5a6a63]">
            Chưa có bữa ăn nào trong ngày này.
          </div>
        ) : (
          dayMeals.map((m) => {
            const expanded = expandedMealId === m.id;
            return (
              <div key={m.id} className="card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedMealId(expanded ? null : m.id)}
                  className="w-full p-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#fafbf9]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {m.photoDataUrl ? (
                      <img
                        src={m.photoDataUrl}
                        alt={m.title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#e3e8df]"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 text-xs font-bold">
                        {MEAL_TYPE_META[m.mealType].shortLabel}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#16211d] truncate">
                        {m.title}
                      </div>
                      <div className="text-xs text-[#5a6a63] tabular-nums mt-0.5">
                        {m.time} · {MEAL_TYPE_META[m.mealType].label} ·{" "}
                        <strong>{formatNumber(m.totalCalories)} kcal</strong>
                      </div>
                      <div className="text-[11px] text-[#6d7d76] tabular-nums">
                        P {m.totalProteinG}g · C {m.totalCarbsG}g · F {m.totalFatG}g · Xơ {m.totalFiberG}g
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <ScoreBadge score={m.score.total} grade={m.score.grade} size="sm" />
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 text-[#8fa098]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#8fa098]" />
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-[#eef2ec] space-y-3 bg-[#fbfcfa]">
                    {/* Score Breakdown */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      {[
                        { label: "Mật độ đạm", val: m.score.proteinScore, max: 30 },
                        { label: "Khớp mục tiêu", val: m.score.macroFitScore, max: 30 },
                        { label: "Chất xơ/nguyên bản", val: m.score.qualityScore, max: 25 },
                        { label: "Ít chế biến/dầu", val: m.score.processingScore, max: 15 },
                      ].map((part) => (
                        <div
                          key={part.label}
                          className="rounded-lg bg-white border border-[#e6ebe4] p-2"
                        >
                          <div className="text-[10px] font-semibold text-[#5a6a63]">
                            {part.label}
                          </div>
                          <div className="text-xs font-extrabold text-[#16211d] tabular-nums mt-0.5">
                            {part.val}/{part.max}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg bg-teal-50/70 border border-teal-200 px-3 py-2 text-xs text-teal-900">
                      <strong>Gợi ý:</strong> {m.score.tip}
                    </div>

                    {m.items.length > 0 && (
                      <div className="text-xs text-[#4d5d56] space-y-1">
                        {m.items.map((it) => (
                          <div key={it.id} className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              • {it.name} ({it.amount})
                            </span>
                            <span className="tabular-nums shrink-0 font-semibold">
                              {it.calories} kcal
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditMeal(m)}
                        className="btn-secondary min-h-[36px] px-3 text-xs"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Xóa bữa "${m.title}"?`)) {
                            removeMeal(m.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}

export default function MealsPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-[#5a6a63]">Đang tải nhật ký bữa ăn...</div>}>
      <MealsContent />
    </Suspense>
  );
}
