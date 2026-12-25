"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Droplets,
  Info,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Target,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { GOAL_TYPE_META } from "@/lib/nutrition";
import { formatNumber, formatSigned, formatViDate, makeId } from "@/lib/format";
import type { GoalItem, GoalType } from "@/lib/types";

export default function GoalsPage() {
  const {
    ready,
    profile,
    latestMetric,
    goals,
    activeGoal,
    plan,
    settings,
    saveGoal,
    activateGoal,
    removeGoal,
    saveSettings,
  } = useApp();

  const [showForm, setShowForm] = useState(false);
  const [formAutoOpened, setFormAutoOpened] = useState(false);

  useEffect(() => {
    if (ready && !formAutoOpened && goals.length === 0) {
      setShowForm(true);
      setFormAutoOpened(true);
    }
  }, [ready, formAutoOpened, goals.length]);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<GoalType>("cut");
  const [targetWeightKg, setTargetWeightKg] = useState("");
  const [targetBodyFatPct, setTargetBodyFatPct] = useState("");
  const [weeklyRateKg, setWeeklyRateKg] = useState("0.5");
  const [targetDate, setTargetDate] = useState("");
  const [description, setDescription] = useState("");
  const [makeActive, setMakeActive] = useState(true);
  const [saving, setSaving] = useState(false);

  // Manual override draft
  const [showOverride, setShowOverride] = useState(settings.nutritionOverride.enabled);
  const [ovCalories, setOvCalories] = useState(
    String(settings.nutritionOverride.calories || plan?.calories || 2000)
  );
  const [ovProtein, setOvProtein] = useState(
    String(settings.nutritionOverride.proteinG || plan?.proteinG || 140)
  );
  const [ovCarbs, setOvCarbs] = useState(
    String(settings.nutritionOverride.carbsG || plan?.carbsG || 200)
  );
  const [ovFat, setOvFat] = useState(
    String(settings.nutritionOverride.fatG || plan?.fatG || 65)
  );
  const [ovFiber, setOvFiber] = useState(
    String(settings.nutritionOverride.fiberG || plan?.fiberG || 28)
  );
  const [ovWater, setOvWater] = useState(
    String(settings.nutritionOverride.waterMl || plan?.waterMl || 2500)
  );
  const [ovMessage, setOvMessage] = useState("");

  const applyPreset = (t: GoalType) => {
    setType(t);
    setWeeklyRateKg(String(GOAL_TYPE_META[t].defaultRateKg));
    if (!title.trim()) {
      setTitle(
        t === "cut"
          ? "Giảm mỡ, giữ cơ nạc"
          : t === "bulk"
          ? "Tăng cơ sạch (Lean Bulk)"
          : t === "recomp"
          ? "Tái cấu trúc cơ thể"
          : "Duy trì vóc dáng & hiệu suất"
      );
    }
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const next: GoalItem = {
        id: makeId("goal"),
        title: title.trim(),
        type,
        targetWeightKg: targetWeightKg ? Number(targetWeightKg) : undefined,
        targetBodyFatPct: targetBodyFatPct ? Number(targetBodyFatPct) : undefined,
        weeklyRateKg: type === "maintain" ? 0 : Math.max(0, Number(weeklyRateKg) || 0),
        targetDate: targetDate || undefined,
        description: description.trim() || undefined,
        isActive: makeActive || goals.length === 0,
        isCompleted: false,
        createdAt: new Date().toISOString(),
      };
      await saveGoal(next);
      setTitle("");
      setTargetWeightKg("");
      setTargetBodyFatPct("");
      setTargetDate("");
      setDescription("");
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const openOverrideEditor = () => {
    if (plan) {
      setOvCalories(String(settings.nutritionOverride.enabled ? settings.nutritionOverride.calories : plan.calories));
      setOvProtein(String(settings.nutritionOverride.enabled ? settings.nutritionOverride.proteinG : plan.proteinG));
      setOvCarbs(String(settings.nutritionOverride.enabled ? settings.nutritionOverride.carbsG : plan.carbsG));
      setOvFat(String(settings.nutritionOverride.enabled ? settings.nutritionOverride.fatG : plan.fatG));
      setOvFiber(String(settings.nutritionOverride.enabled ? settings.nutritionOverride.fiberG : plan.fiberG));
      setOvWater(String(settings.nutritionOverride.enabled ? settings.nutritionOverride.waterMl : plan.waterMl));
    }
    setShowOverride(true);
    setOvMessage("");
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings({
      ...settings,
      nutritionOverride: {
        enabled: true,
        calories: Math.max(800, Math.round(Number(ovCalories) || 2000)),
        proteinG: Math.max(20, Math.round(Number(ovProtein) || 120)),
        carbsG: Math.max(0, Math.round(Number(ovCarbs) || 180)),
        fatG: Math.max(20, Math.round(Number(ovFat) || 60)),
        fiberG: Math.max(10, Math.round(Number(ovFiber) || 25)),
        waterMl: Math.max(1000, Math.round(Number(ovWater) || 2500)),
      },
      updatedAt: new Date().toISOString(),
    });
    setOvMessage("Đã lưu mức dinh dưỡng chỉnh tay.");
  };

  const handleResetAuto = async () => {
    await saveSettings({
      ...settings,
      nutritionOverride: {
        ...settings.nutritionOverride,
        enabled: false,
      },
      updatedAt: new Date().toISOString(),
    });
    setShowOverride(false);
    setOvMessage("Đã quay về công thức tự động.");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211d] tracking-tight">
            Mục tiêu & Dinh dưỡng
          </h1>
          <p className="text-xs sm:text-sm text-[#5a6a63] mt-0.5">
            Chọn 1 mục tiêu đang chạy để hệ thống tự tính calo, macro và chấm điểm bữa ăn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="btn-primary shrink-0 px-3.5 text-sm"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Thêm mục tiêu</span>
          <span className="sm:hidden">Thêm</span>
        </button>
      </div>

      {/* Add Goal Form */}
      {showForm && (
        <form onSubmit={handleCreateGoal} className="card p-4 sm:p-5 space-y-4 border-teal-200">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Tạo mục tiêu mới
            </h2>
            {goals.length > 0 && (
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-xs font-semibold text-[#5a6a63] hover:text-[#16211d]"
              >
                Đóng
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.keys(GOAL_TYPE_META) as GoalType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => applyPreset(t)}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  type === t
                    ? "bg-teal-700 text-white border-teal-700"
                    : "bg-[#f8faf7] text-[#16211d] border-[#e3e8df] hover:border-teal-300"
                }`}
              >
                <div className="text-xs font-bold">{GOAL_TYPE_META[t].shortLabel}</div>
                <div className={`text-[10px] mt-0.5 ${type === t ? "text-teal-100" : "text-[#5a6a63]"}`}>
                  {t === "maintain" ? "0 kg/tuần" : `~${GOAL_TYPE_META[t].defaultRateKg} kg/tuần`}
                </div>
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs font-semibold text-[#33423b] block mb-1">
              Tên mục tiêu *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Giảm mỡ xuống 15% body fat"
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Cân nặng đích (kg)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
                placeholder="vd: 68"
                className="input-field"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Body Fat đích (%)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={targetBodyFatPct}
                onChange={(e) => setTargetBodyFatPct(e.target.value)}
                placeholder="vd: 15"
                className="input-field"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Tốc độ (kg/tuần)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.05"
                min="0"
                max="1.5"
                disabled={type === "maintain"}
                value={type === "maintain" ? "0" : weeklyRateKg}
                onChange={(e) => setWeeklyRateKg(e.target.value)}
                className="input-field disabled:bg-[#f0f3ee]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Ngày dự kiến đạt (tùy chọn)
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Ghi chú / Chiến lược
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="vd: Tập 4 buổi/tuần, 8.000 bước/ngày"
                className="input-field"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#33423b] cursor-pointer">
            <input
              type="checkbox"
              checked={makeActive}
              onChange={(e) => setMakeActive(e.target.checked)}
              className="w-4 h-4 accent-teal-700"
            />
            Kích hoạt ngay để tính kế hoạch dinh dưỡng
          </label>

          <button type="submit" disabled={saving} className="btn-primary w-full sm:w-auto">
            <Check className="w-4 h-4" />
            <span>Lưu mục tiêu</span>
          </button>
        </form>
      )}

      {/* Goal List */}
      <section className="space-y-2.5">
        <h2 className="font-bold text-[15px] text-[#16211d] flex items-center gap-2">
          <Target className="w-4 h-4 text-teal-700" />
          Danh sách mục tiêu ({goals.length})
        </h2>

        {goals.length === 0 ? (
          <div className="card p-5 text-center text-sm text-[#5a6a63]">
            Chưa có mục tiêu nào. Hãy tạo mục tiêu đầu tiên ở biểu mẫu phía trên.
          </div>
        ) : (
          goals.map((g) => {
            const meta = GOAL_TYPE_META[g.type];
            const isActive = activeGoal?.id === g.id;
            return (
              <div
                key={g.id}
                className={`card p-4 transition-colors ${
                  isActive ? "border-teal-500 ring-1 ring-teal-500/20" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-700 text-white">
                          <CheckCircle2 className="w-3 h-3" /> Đang áp dụng
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-[15px] text-[#16211d] mt-1.5">
                      {g.title}
                    </h3>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#5a6a63] mt-1">
                      {g.targetWeightKg !== undefined && (
                        <span>Cân nặng đích: <strong>{g.targetWeightKg} kg</strong></span>
                      )}
                      {g.targetBodyFatPct !== undefined && (
                        <span>BF đích: <strong>{g.targetBodyFatPct}%</strong></span>
                      )}
                      <span>
                        Tốc độ:{" "}
                        <strong>
                          {g.type === "maintain" ? "Duy trì" : `${g.weeklyRateKg} kg/tuần`}
                        </strong>
                      </span>
                      {g.targetDate && <span>Hạn: {formatViDate(g.targetDate)}</span>}
                    </div>
                    {g.description && (
                      <p className="text-xs text-[#677770] mt-1.5">{g.description}</p>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5 shrink-0">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => activateGoal(g.id)}
                        className="min-h-[36px] px-3 rounded-lg bg-teal-50 text-teal-700 text-xs font-bold hover:bg-teal-100 cursor-pointer"
                      >
                        Áp dụng
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa mục tiêu "${g.title}"?`)) {
                          removeGoal(g.id);
                        }
                      }}
                      aria-label="Xóa mục tiêu"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#8fa098] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Nutrition Plan Section (Feature 4) */}
      <section className="card p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-base text-[#16211d]">
              Kế hoạch dinh dưỡng hàng ngày
            </h2>
            <p className="text-xs text-[#5a6a63] mt-0.5">
              {plan
                ? `Công thức ${plan.bmrFormula} · Dựa trên ${latestMetric?.weightKg} kg${
                    latestMetric?.bodyFatPct !== undefined ? ` / ${latestMetric.bodyFatPct}% BF` : ""
                  }`
                : "Cần nhập chỉ số cơ thể ở mục Chỉ số để tính tự động."}
            </p>
          </div>
          {plan && (
            <button
              type="button"
              onClick={openOverrideEditor}
              className="btn-secondary min-h-[36px] px-3 text-xs shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{plan.isOverridden ? "Sửa chỉnh tay" : "Chỉnh tay"}</span>
            </button>
          )}
        </div>

        {!profile || !latestMetric || !plan ? (
          <div className="rounded-xl bg-[#f5f7f3] border border-dashed border-[#cbd5c9] p-5 text-center space-y-2">
            <p className="text-sm text-[#5a6a63]">
              Chưa đủ chỉ số cơ thể (chiều cao, tuổi, giới tính, cân nặng).
            </p>
            <Link href="/body" className="btn-primary text-sm">
              Đến trang Chỉ số cơ thể
            </Link>
          </div>
        ) : (
          <>
            {/* BMR / TDEE / Target KPIs */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[#f5f7f3] p-3 text-center">
                <div className="text-[11px] font-semibold text-[#5a6a63]">BMR</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums text-[#16211d]">
                  {formatNumber(plan.bmr)}
                </div>
                <div className="text-[10px] text-[#6d7d76]">kcal nghỉ</div>
              </div>
              <div className="rounded-xl bg-[#f5f7f3] p-3 text-center">
                <div className="text-[11px] font-semibold text-[#5a6a63]">TDEE</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums text-[#16211d]">
                  {formatNumber(plan.tdee)}
                </div>
                <div className="text-[10px] text-[#6d7d76]">kcal duy trì</div>
              </div>
              <div className="rounded-xl bg-teal-700 text-white p-3 text-center">
                <div className="text-[11px] font-semibold text-teal-100">Mục tiêu</div>
                <div className="text-base sm:text-lg font-extrabold tabular-nums">
                  {formatNumber(plan.calories)}
                </div>
                <div className="text-[10px] text-teal-100">
                  {formatSigned(plan.dailyDeltaKcal, "kcal")}
                </div>
              </div>
            </div>

            {/* Macro Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                <div className="text-[11px] font-bold text-sky-800">Đạm (Protein)</div>
                <div className="text-xl font-extrabold tabular-nums text-sky-900 mt-0.5">
                  {plan.proteinG}g
                </div>
                <div className="text-[11px] text-sky-700">{plan.proteinPct}% kcal</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <div className="text-[11px] font-bold text-amber-800">Tinh bột</div>
                <div className="text-xl font-extrabold tabular-nums text-amber-900 mt-0.5">
                  {plan.carbsG}g
                </div>
                <div className="text-[11px] text-amber-700">{plan.carbsPct}% kcal</div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                <div className="text-[11px] font-bold text-rose-800">Chất béo</div>
                <div className="text-xl font-extrabold tabular-nums text-rose-900 mt-0.5">
                  {plan.fatG}g
                </div>
                <div className="text-[11px] text-rose-700">{plan.fatPct}% kcal</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-[#4d5d56] bg-[#f8faf7] rounded-xl px-3.5 py-2.5 border border-[#e8ede6]">
              <span>Chất xơ khuyến nghị: <strong>{plan.fiberG}g/ngày</strong></span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-sky-500" />
                Nước uống: <strong>{(plan.waterMl / 1000).toFixed(1)} lít/ngày</strong>
              </span>
            </div>

            {/* Safety Warnings */}
            {plan.warnings.length > 0 && (
              <div className="space-y-2">
                {plan.warnings.map((w, i) => (
                  <div
                    key={i}
                    className={`rounded-xl p-3 text-xs flex items-start gap-2 border ${
                      w.level === "danger"
                        ? "bg-rose-50 border-rose-200 text-rose-800"
                        : w.level === "warning"
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-sky-50 border-sky-200 text-sky-800"
                    }`}
                  >
                    {w.level === "info" ? (
                      <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span className="leading-relaxed">{w.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Meal Distribution Suggestion */}
            <div>
              <h3 className="text-xs font-bold text-[#4a5a53] uppercase tracking-wider mb-2">
                Gợi ý phân bổ theo bữa
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.values(plan.mealSplit).map((slot) => (
                  <div
                    key={slot.label}
                    className="rounded-xl bg-[#f5f7f3] p-2.5 border border-[#e6ebe4]"
                  >
                    <div className="text-xs font-bold text-[#16211d]">{slot.label}</div>
                    <div className="text-sm font-extrabold tabular-nums text-teal-700 mt-0.5">
                      {slot.calories} kcal
                    </div>
                    <div className="text-[11px] text-[#5a6a63]">
                      Đạm ~{slot.proteinG}g ({slot.pct}%)
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Override Editor */}
            {showOverride && (
              <form
                onSubmit={handleSaveOverride}
                className="rounded-xl bg-[#f8faf7] border border-teal-200 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-teal-800">
                    Chỉnh tay Calo & Macro (Override)
                  </div>
                  {settings.nutritionOverride.enabled && (
                    <button
                      type="button"
                      onClick={handleResetAuto}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#5a6a63] hover:text-teal-700 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Về tự động
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-[#4a5a53]">Calo (kcal)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ovCalories}
                      onChange={(e) => setOvCalories(e.target.value)}
                      className="input-field mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#4a5a53]">Đạm (g)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ovProtein}
                      onChange={(e) => setOvProtein(e.target.value)}
                      className="input-field mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#4a5a53]">Carb (g)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ovCarbs}
                      onChange={(e) => setOvCarbs(e.target.value)}
                      className="input-field mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#4a5a53]">Fat (g)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ovFat}
                      onChange={(e) => setOvFat(e.target.value)}
                      className="input-field mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#4a5a53]">Chất xơ (g)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ovFiber}
                      onChange={(e) => setOvFiber(e.target.value)}
                      className="input-field mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-[#4a5a53]">Nước (ml)</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={ovWater}
                      onChange={(e) => setOvWater(e.target.value)}
                      className="input-field mt-1"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" className="btn-primary min-h-[40px] text-xs px-4">
                    Lưu chỉnh tay
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOverride(false)}
                    className="btn-secondary min-h-[40px] text-xs px-4"
                  >
                    Đóng
                  </button>
                  {ovMessage && (
                    <span className="text-xs font-semibold text-emerald-700">{ovMessage}</span>
                  )}
                </div>
              </form>
            )}
          </>
        )}
      </section>

      <p className="text-[11px] text-[#73847c] text-center leading-relaxed px-2">
        Lưu ý: Các công thức BMR/TDEE và macro chỉ mang tính tham khảo cho tập luyện cá nhân, không thay thế tư vấn y khoa chuyên sâu.
      </p>
    </div>
  );
}
