"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { vi } from "date-fns/locale";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Scale,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/components/AppContext";
import { ScoreBadge } from "@/components/SharedWidgets";
import { getGradeFromScore } from "@/lib/meal-scoring";
import { GOAL_TYPE_META, KCAL_PER_KG_FAT, MEAL_TYPE_META } from "@/lib/nutrition";
import { formatNumber, formatSigned, formatViDate, formatViShortDate, todayISO } from "@/lib/format";

type PeriodMode = "day" | "week" | "month";

export default function SummaryPage() {
  const { plan, activeGoal, meals, bodyMetrics, dailyStatuses } = useApp();
  const [mode, setMode] = useState<PeriodMode>("week");
  const [anchorDate, setAnchorDate] = useState(todayISO());

  const range = useMemo(() => {
    const base = parseISO(anchorDate);
    if (mode === "day") {
      return {
        start: anchorDate,
        end: anchorDate,
        label: format(base, "dd/MM/yyyy", { locale: vi }),
      };
    }
    if (mode === "week") {
      const s = startOfWeek(base, { weekStartsOn: 1 });
      const e = endOfWeek(base, { weekStartsOn: 1 });
      return {
        start: format(s, "yyyy-MM-dd"),
        end: format(e, "yyyy-MM-dd"),
        label: `${format(s, "dd/MM")} – ${format(e, "dd/MM/yyyy")}`,
      };
    }
    const s = startOfMonth(base);
    const e = endOfMonth(base);
    return {
      start: format(s, "yyyy-MM-dd"),
      end: format(e, "yyyy-MM-dd"),
      label: format(s, "'Tháng' MM/yyyy", { locale: vi }),
    };
  }, [mode, anchorDate]);

  const shiftPeriod = (dir: -1 | 1) => {
    const base = parseISO(anchorDate);
    const next =
      mode === "day"
        ? addDays(base, dir)
        : mode === "week"
        ? addWeeks(base, dir)
        : addMonths(base, dir);
    setAnchorDate(format(next, "yyyy-MM-dd"));
  };

  const periodMeals = useMemo(
    () => meals.filter((m) => m.date >= range.start && m.date <= range.end),
    [meals, range]
  );

  // Group meals by date
  const dailySummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        kcal: number;
        protein: number;
        carbs: number;
        fat: number;
        fiber: number;
        scoreSum: number;
        count: number;
        isComplete: boolean;
      }
    >();

    for (const m of periodMeals) {
      const cur = map.get(m.date) ?? {
        date: m.date,
        kcal: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        scoreSum: 0,
        count: 0,
        isComplete: Boolean(dailyStatuses[m.date]?.isComplete),
      };
      cur.kcal += m.totalCalories;
      cur.protein += m.totalProteinG;
      cur.carbs += m.totalCarbsG;
      cur.fat += m.totalFatG;
      cur.fiber += m.totalFiberG;
      cur.scoreSum += m.score.total;
      cur.count += 1;
      map.set(m.date, cur);
    }

    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [periodMeals, dailyStatuses]);

  // Only use "Đã ghi đủ ngày" days for averages (fallback to all logged days only in Day mode)
  const completeDays = useMemo(
    () =>
      mode === "day"
        ? dailySummaries
        : dailySummaries.filter((d) => d.isComplete),
    [dailySummaries, mode]
  );

  const incompleteCount = useMemo(
    () => (mode === "day" ? 0 : dailySummaries.filter((d) => !d.isComplete).length),
    [dailySummaries, mode]
  );

  const stats = useMemo(() => {
    const n = completeDays.length;
    if (n === 0) {
      return null;
    }
    const sum = completeDays.reduce(
      (acc, d) => ({
        kcal: acc.kcal + d.kcal,
        protein: acc.protein + d.protein,
        carbs: acc.carbs + d.carbs,
        fat: acc.fat + d.fat,
        fiber: acc.fiber + d.fiber,
        scoreSum: acc.scoreSum + d.scoreSum,
        mealCount: acc.mealCount + d.count,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, scoreSum: 0, mealCount: 0 }
    );

    const avgKcal = sum.kcal / n;
    const totalDeltaTdee = plan ? sum.kcal - plan.tdee * n : 0;
    const avgDeltaTdee = plan ? avgKcal - plan.tdee : 0;
    const totalDeltaTarget = plan ? sum.kcal - plan.calories * n : 0;
    const adherenceDays = plan
      ? completeDays.filter((d) => Math.abs(d.kcal - plan.calories) <= 150).length
      : 0;
    const adherencePct = Math.round((adherenceDays / n) * 100);
    const avgScore =
      sum.mealCount > 0 ? Math.round(sum.scoreSum / sum.mealCount) : null;
    const predictedWeightDeltaKg = totalDeltaTdee / KCAL_PER_KG_FAT;

    return {
      daysCount: n,
      avgKcal,
      avgProtein: sum.protein / n,
      avgCarbs: sum.carbs / n,
      avgFat: sum.fat / n,
      avgFiber: sum.fiber / n,
      totalDeltaTdee,
      avgDeltaTdee,
      totalDeltaTarget,
      adherencePct,
      avgScore,
      predictedWeightDeltaKg,
    };
  }, [completeDays, plan]);

  // Real weight delta across the period (from Feature 1 history)
  const weightTrend = useMemo(() => {
    const sorted = [...bodyMetrics].sort((a, b) => a.date.localeCompare(b.date));
    const inRange = sorted.filter((m) => m.date >= range.start && m.date <= range.end);
    const beforeRange = sorted.filter((m) => m.date < range.start);
    const first = inRange.length >= 2 ? inRange[0] : beforeRange[beforeRange.length - 1] ?? inRange[0];
    const last = inRange[inRange.length - 1];
    const actualDelta =
      first && last && first.id !== last.id
        ? Math.round((last.weightKg - first.weightKg) * 100) / 100
        : null;
    return {
      series: sorted.slice(-12).map((m) => ({
        date: formatViShortDate(m.date),
        weight: m.weightKg,
      })),
      first,
      last,
      actualDelta,
    };
  }, [bodyMetrics, range]);

  const barData = useMemo(() => {
    if (mode === "day") {
      return periodMeals.map((m) => ({
        name: `${MEAL_TYPE_META[m.mealType].shortLabel} ${m.time}`,
        kcal: m.totalCalories,
        score: m.score.total,
      }));
    }
    return dailySummaries.map((d) => ({
      name: formatViShortDate(d.date),
      kcal: d.kcal,
      complete: d.isComplete,
      target: plan?.calories ?? 0,
      tdee: plan?.tdee ?? 0,
    }));
  }, [mode, periodMeals, dailySummaries, plan]);

  const barYAxisMax = useMemo(() => {
    const maxData = barData.reduce((m, d) => Math.max(m, d.kcal || 0), 0);
    const refMax = mode === "day" || !plan ? 0 : Math.max(plan.tdee, plan.calories);
    const top = Math.max(maxData, refMax, 500) * 1.12;
    return Math.ceil(top / 100) * 100;
  }, [barData, mode, plan]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211d] tracking-tight">
          Tổng kết & Tiến độ
        </h1>
        <p className="text-xs sm:text-sm text-[#5a6a63] mt-0.5">
          Đối chiếu lượng calo, điểm bữa ăn và biến động cân nặng theo Ngày / Tuần / Tháng.
        </p>
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-3 p-1 rounded-2xl bg-[#e9eee7]">
        {(
          [
            { k: "day", label: "Ngày" },
            { k: "week", label: "Tuần" },
            { k: "month", label: "Tháng" },
          ] as Array<{ k: PeriodMode; label: string }>
        ).map((item) => (
          <button
            key={item.k}
            type="button"
            onClick={() => setMode(item.k)}
            className={`min-h-[40px] rounded-xl text-sm font-bold transition-colors cursor-pointer ${
              mode === item.k
                ? "bg-white text-teal-700 shadow-xs"
                : "text-[#5a6a63] hover:text-[#16211d]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Period Navigation */}
      <div className="card p-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => shiftPeriod(-1)}
          aria-label="Kỳ trước"
          className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#eef2ec] cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center">
          <div className="font-bold text-sm text-[#16211d]">{range.label}</div>
          {activeGoal && (
            <div className="text-[11px] text-teal-700 font-semibold">
              {GOAL_TYPE_META[activeGoal.type].shortLabel}: {activeGoal.title}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => shiftPeriod(1)}
          aria-label="Kỳ sau"
          className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[#eef2ec] cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {incompleteCount > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Đã tự động bỏ qua <strong>{incompleteCount} ngày chưa chốt đủ dữ liệu</strong> khỏi phép tính trung bình để tránh thâm hụt giả.
          </span>
        </div>
      )}

      {!stats ? (
        <div className="card p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-[#16211d]">
            Chưa có đủ dữ liệu trong kỳ này
          </p>
          <p className="text-xs text-[#5a6a63]">
            {mode === "day"
              ? "Hãy ghi bữa ăn cho ngày này để xem tổng kết."
              : "Hãy đánh dấu 'Đã ghi đủ ngày' cho các ngày đã log xong trong mục Bữa ăn."}
          </p>
          <Link href="/meals" className="btn-primary text-xs mt-1">
            Đến trang Bữa ăn
          </Link>
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="card p-3.5">
              <div className="text-[11px] font-semibold text-[#5a6a63]">
                {mode === "day" ? "Tổng calo" : "Calo TB / ngày"}
              </div>
              <div className="text-lg font-extrabold tabular-nums text-[#16211d] mt-0.5">
                {formatNumber(stats.avgKcal)}
              </div>
              {plan && (
                <div className="text-[11px] text-[#6d7d76]">
                  MT: {formatNumber(plan.calories)} kcal
                </div>
              )}
            </div>

            <div className="card p-3.5">
              <div className="text-[11px] font-semibold text-[#5a6a63]">
                {mode === "day" ? "So với TDEE" : "Tổng delta vs TDEE"}
              </div>
              <div
                className={`text-lg font-extrabold tabular-nums mt-0.5 flex items-center gap-1 ${
                  stats.totalDeltaTdee <= 0 ? "text-emerald-700" : "text-orange-600"
                }`}
              >
                {stats.totalDeltaTdee <= 0 ? (
                  <TrendingDown className="w-4 h-4 shrink-0" />
                ) : (
                  <TrendingUp className="w-4 h-4 shrink-0" />
                )}
                <span>{formatSigned(stats.totalDeltaTdee)}</span>
              </div>
              <div className="text-[11px] text-[#6d7d76]">
                {stats.daysCount} ngày đã tính
              </div>
            </div>

            <div className="card p-3.5">
              <div className="text-[11px] font-semibold text-[#5a6a63]">
                Điểm bữa ăn TB
              </div>
              <div className="mt-1">
                {stats.avgScore !== null ? (
                  <ScoreBadge
                    score={stats.avgScore}
                    grade={getGradeFromScore(stats.avgScore)}
                  />
                ) : (
                  "—"
                )}
              </div>
            </div>

            <div className="card p-3.5">
              <div className="text-[11px] font-semibold text-[#5a6a63]">
                Đạt mục tiêu (±150 kcal)
              </div>
              <div className="text-lg font-extrabold tabular-nums text-teal-700 mt-0.5">
                {stats.adherencePct}%
              </div>
              <div className="text-[11px] text-[#6d7d76]">
                Độ bám kế hoạch
              </div>
            </div>
          </div>

          {/* Average Macros */}
          <section className="card p-4 space-y-2.5">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Macro {mode === "day" ? "trong ngày" : "trung bình / ngày"}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                <div className="font-semibold text-sky-800">Đạm (Protein)</div>
                <div className="text-lg font-extrabold text-sky-900 tabular-nums mt-0.5">
                  {Math.round(stats.avgProtein)}g
                </div>
                {plan && <div className="text-[11px] text-sky-700">MT: {plan.proteinG}g</div>}
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                <div className="font-semibold text-amber-800">Tinh bột (Carbs)</div>
                <div className="text-lg font-extrabold text-amber-900 tabular-nums mt-0.5">
                  {Math.round(stats.avgCarbs)}g
                </div>
                {plan && <div className="text-[11px] text-amber-700">MT: {plan.carbsG}g</div>}
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3">
                <div className="font-semibold text-rose-800">Chất béo (Fat)</div>
                <div className="text-lg font-extrabold text-rose-900 tabular-nums mt-0.5">
                  {Math.round(stats.avgFat)}g
                </div>
                {plan && <div className="text-[11px] text-rose-700">MT: {plan.fatG}g</div>}
              </div>
              <div className="rounded-xl bg-[#f5f7f3] border border-[#e3e8df] p-3">
                <div className="font-semibold text-[#4a5a53]">Chất xơ</div>
                <div className="text-lg font-extrabold text-[#16211d] tabular-nums mt-0.5">
                  {Math.round(stats.avgFiber)}g
                </div>
                {plan && <div className="text-[11px] text-[#6d7d76]">MT: {plan.fiberG}g</div>}
              </div>
            </div>
          </section>

          {/* Calories Chart */}
          <section className="card p-4 space-y-2">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              {mode === "day"
                ? "Calo theo từng bữa ăn"
                : "Biểu đồ Calo theo ngày vs Mục tiêu & TDEE"}
            </h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 42, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e9eee7" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#5a6a63" }} />
                  <YAxis domain={[0, barYAxisMax]} tick={{ fontSize: 10, fill: "#5a6a63" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #e3e8df",
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="kcal"
                    name="Calo nạp (kcal)"
                    fill="#0f766e"
                    radius={[6, 6, 0, 0]}
                  />
                  {mode !== "day" && plan && (
                    <ReferenceLine
                      y={plan.calories}
                      stroke="#0284c7"
                      strokeDasharray="4 4"
                      label={{ value: "MT", position: "right", fontSize: 10, fill: "#0284c7" }}
                    />
                  )}
                  {mode !== "day" && plan && (
                    <ReferenceLine
                      y={plan.tdee}
                      stroke="#ea580c"
                      strokeDasharray="4 4"
                      label={{ value: "TDEE", position: "right", fontSize: 10, fill: "#ea580c" }}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Predicted vs Actual Weight Change */}
          {mode !== "day" && plan && (
            <section className="card p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-teal-700" />
                <h2 className="font-bold text-[15px] text-[#16211d]">
                  Đối chiếu lý thuyết Calo vs cân nặng thực tế
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#f5f7f3] p-3">
                  <div className="text-[11px] font-semibold text-[#5a6a63]">
                    Dự kiến theo calo (7.700 kcal ≈ 1 kg)
                  </div>
                  <div
                    className={`text-xl font-extrabold tabular-nums mt-0.5 ${
                      stats.predictedWeightDeltaKg <= 0 ? "text-emerald-700" : "text-orange-600"
                    }`}
                  >
                    {stats.predictedWeightDeltaKg > 0 ? "+" : ""}
                    {stats.predictedWeightDeltaKg.toFixed(2)} kg
                  </div>
                  <div className="text-[11px] text-[#6d7d76]">
                    Từ tổng {formatSigned(stats.totalDeltaTdee, "kcal")}
                  </div>
                </div>
                <div className="rounded-xl bg-[#f5f7f3] p-3">
                  <div className="text-[11px] font-semibold text-[#5a6a63]">
                    Thay đổi cân nặng thực tế
                  </div>
                  <div className="text-xl font-extrabold tabular-nums text-[#16211d] mt-0.5">
                    {weightTrend.actualDelta !== null
                      ? `${weightTrend.actualDelta > 0 ? "+" : ""}${weightTrend.actualDelta.toFixed(2)} kg`
                      : "Chưa đủ mốc"}
                  </div>
                  <div className="text-[11px] text-[#6d7d76]">
                    {weightTrend.first && weightTrend.last && weightTrend.first.id !== weightTrend.last.id
                      ? `${formatViDate(weightTrend.first.date)} → ${formatViDate(weightTrend.last.date)}`
                      : "Cần ≥ 2 lần đo ở mục Chỉ số"}
                  </div>
                </div>
              </div>

              {weightTrend.series.length >= 2 && (
                <div className="h-44 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={weightTrend.series}
                      margin={{ top: 6, right: 10, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e9eee7" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#5a6a63" }} />
                      <YAxis domain={["auto", "auto"]} tick={{ fontSize: 10, fill: "#5a6a63" }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: "1px solid #e3e8df",
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="weight"
                        name="Cân nặng (kg)"
                        stroke="#0284c7"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: "#0284c7" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
