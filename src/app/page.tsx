"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Circle,
  Droplets,
  Flame,
  PenLine,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { CalorieRing, MacroBar, ScoreBadge } from "@/components/SharedWidgets";
import { formatNumber, formatSigned, formatViDateLong, todayISO } from "@/lib/format";
import { GOAL_TYPE_META, MEAL_TYPE_META } from "@/lib/nutrition";
import { getGradeFromScore } from "@/lib/meal-scoring";

export default function DashboardPage() {
  const {
    ready,
    profile,
    latestMetric,
    activeGoal,
    plan,
    meals,
    dailyStatuses,
    toggleDayComplete,
  } = useApp();

  const today = todayISO();
  const todayMeals = useMemo(() => meals.filter((m) => m.date === today), [meals, today]);
  const todayStatus = dailyStatuses[today];

  const totals = useMemo(() => {
    return todayMeals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.totalCalories,
        protein: acc.protein + m.totalProteinG,
        carbs: acc.carbs + m.totalCarbsG,
        fat: acc.fat + m.totalFatG,
        fiber: acc.fiber + m.totalFiberG,
        scoreSum: acc.scoreSum + m.score.total,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, scoreSum: 0 }
    );
  }, [todayMeals]);

  const avgScore = todayMeals.length > 0 ? Math.round(totals.scoreSum / todayMeals.length) : null;
  const diffVsTdee = plan ? Math.round(totals.kcal - plan.tdee) : 0;
  const diffVsTarget = plan ? Math.round(totals.kcal - plan.calories) : 0;

  if (!ready) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-44 rounded-lg bg-[#e3e8df]" />
        <div className="h-48 rounded-2xl bg-white border border-[#e3e8df]" />
        <div className="h-32 rounded-2xl bg-white border border-[#e3e8df]" />
      </div>
    );
  }

  // Guided 3-step setup flow when no body profile / metric / goal exists yet
  if (!profile || !latestMetric || !plan) {
    return <OnboardingWizard />;
  }

  return (
    <div className="space-y-4">
      {/* Greeting + Date + Day Complete toggle */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
            {formatViDateLong(today)}
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211d] tracking-tight mt-0.5">
            Chào {profile.name || "bạn"}!
          </h1>
        </div>
        <button
          type="button"
          onClick={() => toggleDayComplete(today, !todayStatus?.isComplete)}
          className={`shrink-0 inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
            todayStatus?.isComplete
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-white text-[#5a6a63] border-[#d5ddd3] hover:bg-[#eef2ec]"
          }`}
        >
          {todayStatus?.isComplete ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <Circle className="w-4 h-4 text-[#9aa8a1]" />
          )}
          <span>{todayStatus?.isComplete ? "Đã ghi đủ ngày" : "Chưa chốt ngày"}</span>
        </button>
      </div>

      {/* Hero Calorie & Dual Balance Card */}
      <section className="card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <CalorieRing consumed={totals.kcal} target={plan.calories} />

          <div className="flex-1 w-full space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#f5f7f3] p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63] flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  <span>Đã ăn hôm nay</span>
                </div>
                <div className="text-lg font-extrabold tabular-nums text-[#16211d] mt-0.5">
                  {formatNumber(totals.kcal)}{" "}
                  <span className="text-xs font-medium text-[#5a6a63]">kcal</span>
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7f3] p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">
                  TDEE duy trì
                </div>
                <div className="text-lg font-extrabold tabular-nums text-[#16211d] mt-0.5">
                  {formatNumber(plan.tdee)}{" "}
                  <span className="text-xs font-medium text-[#5a6a63]">kcal</span>
                </div>
              </div>
            </div>

            {/* Dual comparison badges: TDEE vs Target */}
            <div className="grid grid-cols-2 gap-2.5">
              <div
                className={`rounded-xl px-3 py-2 border text-xs ${
                  diffVsTdee <= 0
                    ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                    : "bg-orange-50/70 border-orange-200 text-orange-800"
                }`}
              >
                <div className="font-medium opacity-80 flex items-center gap-1">
                  {diffVsTdee <= 0 ? (
                    <TrendingDown className="w-3.5 h-3.5" />
                  ) : (
                    <TrendingUp className="w-3.5 h-3.5" />
                  )}
                  <span>So với TDEE</span>
                </div>
                <div className="font-extrabold tabular-nums text-sm mt-0.5">
                  {formatSigned(diffVsTdee, "kcal")}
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
                <div className="font-medium opacity-80">So với Mục tiêu</div>
                <div className="font-extrabold tabular-nums text-sm mt-0.5">
                  {formatSigned(diffVsTarget, "kcal")}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Macro Progress Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#eef2ec]">
          <MacroBar
            label="Đạm (Protein)"
            value={totals.protein}
            target={plan.proteinG}
            colorClass="bg-sky-500"
          />
          <MacroBar
            label="Tinh bột (Carbs)"
            value={totals.carbs}
            target={plan.carbsG}
            colorClass="bg-amber-500"
          />
          <MacroBar
            label="Chất béo (Fat)"
            value={totals.fat}
            target={plan.fatG}
            colorClass="bg-rose-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5a6a63] pt-1">
          <span>
            Chất xơ:{" "}
            <strong className="text-[#16211d]">
              {Math.round(totals.fiber)}/{plan.fiberG}g
            </strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Droplets className="w-3.5 h-3.5 text-sky-500" />
            Gợi ý nước uống:{" "}
            <strong className="text-[#16211d]">
              {(plan.waterMl / 1000).toFixed(1)} lít/ngày
            </strong>
          </span>
        </div>
      </section>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <Link href="/meals?mode=camera" className="btn-primary w-full">
          <Camera className="w-4 h-4" />
          <span>Chụp bữa ăn</span>
        </Link>
        <Link href="/meals?mode=manual" className="btn-secondary w-full">
          <PenLine className="w-4 h-4" />
          <span>Nhập tay / Nhanh</span>
        </Link>
      </div>

      {/* Avg Meal Score + Active Goal Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <section className="card p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#5a6a63]">
              Điểm bữa ăn hôm nay
            </div>
            {avgScore !== null ? (
              <div className="mt-1.5">
                <ScoreBadge
                  score={avgScore}
                  grade={getGradeFromScore(avgScore)}
                  size="lg"
                />
              </div>
            ) : (
              <div className="text-sm text-[#6b7b74] mt-1">
                Chưa có bữa ăn nào hôm nay
              </div>
            )}
          </div>
          <div className="text-right text-xs text-[#5a6a63]">
            <div>{todayMeals.length} bữa đã ghi</div>
            <Link
              href="/meals"
              className="inline-flex items-center gap-1 text-teal-700 font-semibold mt-1 hover:underline"
            >
              Xem lịch sử <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </section>

        <Link
          href="/goals"
          className="card p-4 hover:border-teal-300 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#5a6a63] flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-teal-700" />
              Mục tiêu đang chạy
            </span>
            {activeGoal && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                  GOAL_TYPE_META[activeGoal.type].badgeClass
                }`}
              >
                {GOAL_TYPE_META[activeGoal.type].shortLabel}
              </span>
            )}
          </div>
          <div className="mt-2">
            <div className="font-bold text-sm text-[#16211d] truncate">
              {activeGoal?.title ?? "Chưa thiết lập mục tiêu"}
            </div>
            <div className="text-xs text-[#5a6a63] mt-0.5 flex items-center justify-between">
              <span>
                Hiện tại: <strong>{latestMetric.weightKg} kg</strong>
                {latestMetric.bodyFatPct !== undefined && ` · ${latestMetric.bodyFatPct}% BF`}
              </span>
              {activeGoal?.targetWeightKg && (
                <span className="font-semibold text-teal-700">
                  → {activeGoal.targetWeightKg} kg
                </span>
              )}
            </div>
          </div>
        </Link>
      </div>

      {/* Today's Meals Preview */}
      <section className="card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-[15px] text-[#16211d]">
            Bữa ăn hôm nay
          </h2>
          <Link
            href="/meals"
            className="text-xs font-semibold text-teal-700 hover:underline flex items-center gap-1"
          >
            Quản lý tất cả <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {todayMeals.length === 0 ? (
          <div className="rounded-xl bg-[#f5f7f3] border border-dashed border-[#cbd5c9] p-5 text-center">
            <p className="text-sm text-[#5a6a63]">
              Chưa có bữa ăn nào được ghi hôm nay.
            </p>
            <p className="text-xs text-[#73847c] mt-1">
              Nhấn &ldquo;Chụp bữa ăn&rdquo; hoặc &ldquo;Nhập tay&rdquo; để bắt đầu tính điểm và macro.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#eef2ec]">
            {todayMeals.map((m) => (
              <Link
                key={m.id}
                href={`/meals?date=${today}`}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-[#f9faf8] rounded-lg px-1.5 -mx-1.5 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {m.photoDataUrl ? (
                    <img
                      src={m.photoDataUrl}
                      alt={m.title}
                      className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[#e3e8df]"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 text-xs font-bold">
                      {MEAL_TYPE_META[m.mealType].shortLabel}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#16211d] truncate">
                      {m.title}
                    </div>
                    <div className="text-xs text-[#5a6a63] tabular-nums">
                      {m.time} · {formatNumber(m.totalCalories)} kcal · Đạm {Math.round(m.totalProteinG)}g
                    </div>
                  </div>
                </div>
                <ScoreBadge score={m.score.total} grade={m.score.grade} size="sm" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
