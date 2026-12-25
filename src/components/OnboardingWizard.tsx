"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Droplets,
  Info,
  Sparkles,
  Target,
} from "lucide-react";
import { useApp } from "./AppContext";
import {
  ACTIVITY_LEVELS,
  buildNutritionPlan,
  calculateBmi,
  getBmiLabel,
  GOAL_TYPE_META,
  syncBodyComposition,
} from "@/lib/nutrition";
import { formatNumber, formatSigned, makeId, todayISO } from "@/lib/format";
import type {
  ActivityLevel,
  BodyMetricEntry,
  Gender,
  GoalItem,
  GoalType,
  UserProfile,
} from "@/lib/types";

const STEP_LABELS = [
  { num: 1, title: "Chỉ số" },
  { num: 2, title: "Mục tiêu" },
  { num: 3, title: "Phân tích" },
] as const;

const GOAL_DEFAULT_TITLES: Record<GoalType, string> = {
  cut: "Giảm mỡ, bảo toàn cơ nạc",
  recomp: "Tái cấu trúc cơ thể (tăng cơ, giảm mỡ)",
  maintain: "Duy trì vóc dáng & hiệu suất tập",
  bulk: "Tăng cơ sạch (Lean Bulk)",
};

const RATE_PRESETS: Record<Exclude<GoalType, "maintain">, Array<{ label: string; value: number }>> = {
  cut: [
    { label: "Nhẹ nhàng", value: 0.25 },
    { label: "Khuyến nghị", value: 0.5 },
    { label: "Nhanh", value: 0.75 },
  ],
  recomp: [
    { label: "Giữ cân", value: 0 },
    { label: "Giảm rất nhẹ", value: 0.15 },
    { label: "Vừa", value: 0.25 },
  ],
  bulk: [
    { label: "Rất sạch", value: 0.15 },
    { label: "Khuyến nghị", value: 0.25 },
    { label: "Nhanh", value: 0.4 },
  ],
};

export function OnboardingWizard() {
  const router = useRouter();
  const { profile, latestMetric, activeGoal, saveProfile, saveBodyMetric, saveGoal } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Step 1: Body metrics
  const [name, setName] = useState(profile?.name ?? "");
  const [gender, setGender] = useState<Gender>(profile?.gender ?? "male");
  const [age, setAge] = useState(String(profile?.age ?? 26));
  const [heightCm, setHeightCm] = useState(String(profile?.heightCm ?? 170));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? "moderate"
  );
  const [weightKg, setWeightKg] = useState(latestMetric ? String(latestMetric.weightKg) : "");
  const [bodyFatPct, setBodyFatPct] = useState(
    latestMetric?.bodyFatPct !== undefined ? String(latestMetric.bodyFatPct) : ""
  );
  const [fatMassKg, setFatMassKg] = useState(
    latestMetric?.fatMassKg !== undefined ? String(latestMetric.fatMassKg) : ""
  );

  // Step 2: Goal
  const [goalType, setGoalType] = useState<GoalType>(activeGoal?.type ?? "cut");
  const [goalTitle, setGoalTitle] = useState(
    activeGoal?.title ?? GOAL_DEFAULT_TITLES[activeGoal?.type ?? "cut"]
  );
  const [targetWeightKg, setTargetWeightKg] = useState(
    activeGoal?.targetWeightKg !== undefined ? String(activeGoal.targetWeightKg) : ""
  );
  const [targetBodyFatPct, setTargetBodyFatPct] = useState(
    activeGoal?.targetBodyFatPct !== undefined ? String(activeGoal.targetBodyFatPct) : ""
  );
  const [weeklyRateKg, setWeeklyRateKg] = useState(
    String(activeGoal?.weeklyRateKg ?? GOAL_TYPE_META["cut"].defaultRateKg)
  );

  const numWeight = Number(weightKg) || 0;
  const numHeight = Number(heightCm) || 0;
  const numAge = Number(age) || 0;
  const numBf = bodyFatPct !== "" ? Number(bodyFatPct) : undefined;
  const numFat = fatMassKg !== "" ? Number(fatMassKg) : undefined;

  const syncedComp = useMemo(() => {
    if (numWeight <= 0) return {};
    return syncBodyComposition({
      weightKg: numWeight,
      bodyFatPct: numBf,
      fatMassKg: numFat,
      changed: numBf !== undefined ? "bf" : numFat !== undefined ? "fat" : "weight",
    });
  }, [numWeight, numBf, numFat]);

  const handleWeightChange = (val: string) => {
    setWeightKg(val);
    const w = Number(val);
    if (!w || w <= 0) return;
    const synced = syncBodyComposition({
      weightKg: w,
      bodyFatPct: numBf,
      fatMassKg: numFat,
      changed: "weight",
    });
    if (synced.fatMassKg !== undefined) setFatMassKg(String(synced.fatMassKg));
    if (synced.bodyFatPct !== undefined) setBodyFatPct(String(synced.bodyFatPct));
  };

  const handleBfChange = (val: string) => {
    setBodyFatPct(val);
    const w = Number(weightKg);
    if (!w || val === "") {
      if (val === "") setFatMassKg("");
      return;
    }
    const synced = syncBodyComposition({
      weightKg: w,
      bodyFatPct: Number(val),
      changed: "bf",
    });
    if (synced.fatMassKg !== undefined) setFatMassKg(String(synced.fatMassKg));
  };

  const handleFatChange = (val: string) => {
    setFatMassKg(val);
    const w = Number(weightKg);
    if (!w || val === "") {
      if (val === "") setBodyFatPct("");
      return;
    }
    const synced = syncBodyComposition({
      weightKg: w,
      fatMassKg: Number(val),
      changed: "fat",
    });
    if (synced.bodyFatPct !== undefined) setBodyFatPct(String(synced.bodyFatPct));
  };

  const handleSelectGoalType = (t: GoalType) => {
    setGoalType(t);
    setWeeklyRateKg(String(GOAL_TYPE_META[t].defaultRateKg));
    const isDefaultTitle = Object.values(GOAL_DEFAULT_TITLES).includes(goalTitle.trim());
    if (!goalTitle.trim() || isDefaultTitle) {
      setGoalTitle(GOAL_DEFAULT_TITLES[t]);
    }
  };

  const validateStep1 = () => {
    if (numWeight < 25 || numWeight > 300) {
      setError("Vui lòng nhập cân nặng hợp lệ (25–300 kg).");
      return false;
    }
    if (numHeight < 100 || numHeight > 240) {
      setError("Vui lòng nhập chiều cao hợp lệ (100–240 cm).");
      return false;
    }
    if (numAge < 12 || numAge > 100) {
      setError("Vui lòng nhập tuổi hợp lệ (12–100 tuổi).");
      return false;
    }
    if (numBf !== undefined && (numBf < 3 || numBf > 65)) {
      setError("Body Fat (%) cần nằm trong khoảng 3%–65% (hoặc để trống nếu chưa đo).");
      return false;
    }
    setError("");
    return true;
  };

  const validateStep2 = () => {
    if (!goalTitle.trim()) {
      setError("Vui lòng đặt tên ngắn gọn cho mục tiêu của bạn.");
      return false;
    }
    if (targetWeightKg !== "") {
      const tw = Number(targetWeightKg);
      if (!tw || tw < 25 || tw > 300) {
        setError("Cân nặng đích không hợp lệ (25–300 kg).");
        return false;
      }
    }
    setError("");
    return true;
  };

  // Live preview of Step 3 analysis
  const draftProfile: UserProfile = useMemo(
    () => ({
      name: name.trim() || "Bạn",
      gender,
      age: Math.round(numAge || 26),
      heightCm: Math.round(numHeight || 170),
      activityLevel,
      updatedAt: new Date().toISOString(),
    }),
    [name, gender, numAge, numHeight, activityLevel]
  );

  const draftMetric: BodyMetricEntry = useMemo(
    () => ({
      id: "draft",
      date: todayISO(),
      weightKg: Math.round((numWeight || 0) * 10) / 10,
      bodyFatPct: syncedComp.bodyFatPct,
      fatMassKg: syncedComp.fatMassKg,
      leanBodyMassKg: syncedComp.leanBodyMassKg,
      createdAt: new Date().toISOString(),
    }),
    [numWeight, syncedComp]
  );

  const draftGoal: GoalItem = useMemo(
    () => ({
      id: "draft",
      title: goalTitle.trim() || GOAL_DEFAULT_TITLES[goalType],
      type: goalType,
      targetWeightKg: targetWeightKg !== "" ? Number(targetWeightKg) : undefined,
      targetBodyFatPct: targetBodyFatPct !== "" ? Number(targetBodyFatPct) : undefined,
      weeklyRateKg: goalType === "maintain" ? 0 : Math.max(0, Number(weeklyRateKg) || 0),
      isActive: true,
      isCompleted: false,
      createdAt: new Date().toISOString(),
    }),
    [goalTitle, goalType, targetWeightKg, targetBodyFatPct, weeklyRateKg]
  );

  const analysisPlan = useMemo(
    () =>
      buildNutritionPlan({
        profile: draftProfile,
        latestMetric: draftMetric,
        activeGoal: draftGoal,
        override: null,
      }),
    [draftProfile, draftMetric, draftGoal]
  );

  const bmi = calculateBmi(draftMetric.weightKg, draftProfile.heightCm);

  const estimatedWeeks = useMemo(() => {
    if (
      !draftGoal.targetWeightKg ||
      draftGoal.type === "maintain" ||
      draftGoal.weeklyRateKg <= 0
    ) {
      return null;
    }
    const delta = Math.abs(draftGoal.targetWeightKg - draftMetric.weightKg);
    if (delta < 0.2) return null;
    return Math.ceil(delta / draftGoal.weeklyRateKg);
  }, [draftGoal, draftMetric.weightKg]);

  const handleComplete = async (redirectToPhysique = false) => {
    if (!validateStep1() || !validateStep2()) return;
    setSaving(true);
    setError("");
    try {
      const nowIso = new Date().toISOString();
      const targetDate =
        estimatedWeeks !== null
          ? new Date(Date.now() + estimatedWeeks * 7 * 86400000).toISOString().slice(0, 10)
          : undefined;

      await saveProfile({ ...draftProfile, updatedAt: nowIso });
      await saveBodyMetric({
        ...draftMetric,
        id: makeId("bm"),
        note: "Chỉ số thiết lập ban đầu",
        createdAt: nowIso,
      });
      await saveGoal({
        ...draftGoal,
        id: makeId("goal"),
        targetDate,
        isActive: true,
        isCompleted: false,
        createdAt: nowIso,
      });

      if (redirectToPhysique) {
        router.push("/body?tab=physique");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể lưu dữ liệu thiết lập.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Welcome Banner (hidden on Step 3 so analysis result sits above the fold) */}
      {step !== 3 && (
        <section className="card p-4 sm:p-5 bg-gradient-to-br from-teal-700 to-emerald-700 text-white border-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Thiết lập nhanh trong 1 phút</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
            Phân tích cơ thể & lập lộ trình cá nhân
          </h1>
          <p className="text-teal-50 text-xs sm:text-sm mt-1 leading-relaxed">
            Chỉ cần làm lần lượt 3 bước bên dưới — hệ thống sẽ phân tích BMR, TDEE và macro trước khi bạn bắt đầu theo dõi bữa ăn.
          </p>
        </section>
      )}

      {/* 3-Step Progress Stepper */}
      <div className="card p-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          {STEP_LABELS.map((s) => {
            const isCurrent = step === s.num;
            const isDone = step > s.num;
            const canClick =
              s.num === 1 || (s.num === 2 && step >= 2) || (s.num === 3 && step === 3);
            return (
              <button
                key={s.num}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && setStep(s.num)}
                className={`min-h-[44px] rounded-xl px-2 py-1.5 flex items-center justify-center gap-1.5 text-xs font-bold transition-colors ${
                  isCurrent
                    ? "bg-teal-700 text-white shadow-xs"
                    : isDone
                    ? "bg-emerald-50 text-emerald-700 cursor-pointer hover:bg-emerald-100"
                    : "bg-[#f3f6f1] text-[#83948c]"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0 ${
                    isCurrent
                      ? "bg-white/20 text-white"
                      : isDone
                      ? "bg-emerald-600 text-white"
                      : "bg-white text-[#83948c]"
                  }`}
                >
                  {isDone ? <Check className="w-3 h-3" /> : s.num}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: BODY METRICS */}
      {step === 1 && (
        <section className="card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Activity className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 className="font-bold text-base text-[#16211d]">
                Bước 1: Chỉ số cơ thể hiện tại
              </h2>
              <p className="text-xs text-[#5a6a63]">
                Nhập các số đo cơ bản để tính chuẩn BMR & TDEE.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Tên của bạn (tùy chọn)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="vd: Quân"
                className="input-field"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Giới tính
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { k: "male", label: "Nam" },
                    { k: "female", label: "Nữ" },
                  ] as Array<{ k: Gender; label: string }>
                ).map((g) => (
                  <button
                    key={g.k}
                    type="button"
                    onClick={() => setGender(g.k)}
                    className={`min-h-[44px] rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                      gender === g.k
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-white text-[#33423b] border-[#d5ddd3] hover:bg-[#f2f6f0]"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Tuổi *
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="26"
                className="input-field font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Cao (cm) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="170"
                className="input-field font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Nặng (kg) *
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={weightKg}
                onChange={(e) => handleWeightChange(e.target.value)}
                placeholder="72.5"
                className="input-field font-bold border-teal-300"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#f5f7f3] border border-[#e3e8df] p-3 space-y-2.5">
            <div className="text-xs font-semibold text-[#33423b]">
              Body Fat / Khối mỡ{" "}
              <span className="font-normal text-[#6d7d76]">
                (không bắt buộc — tự đồng bộ lẫn nhau)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-[#5a6a63] block mb-1">
                  Body Fat (%)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={bodyFatPct}
                  onChange={(e) => handleBfChange(e.target.value)}
                  placeholder="vd: 18.5"
                  className="input-field min-h-[42px]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#5a6a63] block mb-1">
                  Khối mỡ (kg)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={fatMassKg}
                  onChange={(e) => handleFatChange(e.target.value)}
                  placeholder="vd: 13.4"
                  className="input-field min-h-[42px]"
                />
              </div>
            </div>
            {syncedComp.leanBodyMassKg !== undefined && (
              <div className="text-xs font-semibold text-teal-800">
                Cơ nạc ước tính (LBM): {syncedComp.leanBodyMassKg} kg (sẽ dùng công thức Katch-McArdle chuẩn hơn).
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-[#33423b] block mb-1.5">
              Mức độ vận động hàng tuần
            </label>
            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(ACTIVITY_LEVELS) as ActivityLevel[]).map((key) => {
                const info = ACTIVITY_LEVELS[key];
                const selected = activityLevel === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActivityLevel(key)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      selected
                        ? "bg-teal-50 border-teal-500 text-teal-900"
                        : "bg-white border-[#e3e8df] text-[#16211d] hover:bg-[#f8faf7]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold">{info.label}</div>
                      <div className="text-[11px] text-[#5a6a63]">{info.desc}</div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        selected ? "border-teal-700 bg-teal-700 text-white" : "border-[#c4cec3]"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (validateStep1()) setStep(2);
            }}
            className="btn-primary w-full min-h-[48px]"
          >
            <span>Tiếp theo: Chọn mục tiêu</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-center text-xs text-[#6d7d76]">
            Đã từng dùng hoặc muốn xem thử dữ liệu mẫu?{" "}
            <Link href="/settings" className="text-teal-700 font-semibold underline">
              Mở Cài đặt
            </Link>
          </p>
        </section>
      )}

      {/* STEP 2: GOAL SELECTION */}
      {step === 2 && (
        <section className="card p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Target className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 className="font-bold text-base text-[#16211d]">
                Bước 2: Chọn mục tiêu hướng tới
              </h2>
              <p className="text-xs text-[#5a6a63]">
                Mục tiêu quyết định mức calo, tỷ lệ đạm và cách chấm điểm bữa ăn.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(Object.keys(GOAL_TYPE_META) as GoalType[]).map((t) => {
              const meta = GOAL_TYPE_META[t];
              const selected = goalType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleSelectGoalType(t)}
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    selected
                      ? "bg-teal-50 border-teal-600 ring-1 ring-teal-500/20"
                      : "bg-white border-[#e3e8df] hover:border-teal-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#16211d]">
                      {meta.label}
                    </span>
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        selected ? "border-teal-700 bg-teal-700 text-white" : "border-[#c4cec3]"
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                  </div>
                  <p className="text-xs text-[#5a6a63] mt-1 leading-relaxed">
                    {meta.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <div>
            <label className="text-xs font-semibold text-[#33423b] block mb-1">
              Tên mục tiêu
            </label>
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="vd: Giảm mỡ xuống 15% BF"
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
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
                placeholder={
                  goalType === "cut"
                    ? `vd: ${Math.max(40, Math.round((numWeight - 4) * 10) / 10)}`
                    : goalType === "bulk"
                    ? `vd: ${Math.round((numWeight + 3) * 10) / 10}`
                    : `${numWeight}`
                }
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
                placeholder={gender === "male" ? "vd: 15" : "vd: 22"}
                className="input-field"
              />
            </div>
          </div>

          {goalType !== "maintain" && (
            <div className="rounded-xl bg-[#f5f7f3] border border-[#e3e8df] p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#33423b]">
                  Tốc độ {goalType === "bulk" ? "tăng" : "giảm"} mong muốn
                </span>
                <strong className="text-teal-700 tabular-nums">
                  {weeklyRateKg || 0} kg/tuần
                </strong>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {RATE_PRESETS[goalType].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setWeeklyRateKg(String(p.value))}
                    className={`min-h-[38px] rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      Number(weeklyRateKg) === p.value
                        ? "bg-teal-700 text-white border-teal-700"
                        : "bg-white text-[#33423b] border-[#d5ddd3]"
                    }`}
                  >
                    {p.label}
                    <span className="block text-[10px] font-medium opacity-85">
                      {p.value} kg/tuần
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => {
                setError("");
                setStep(1);
              }}
              className="btn-secondary shrink-0 px-4"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (validateStep2()) setStep(3);
              }}
              className="btn-primary flex-1 min-h-[48px] whitespace-nowrap"
            >
              <span>Phân tích chỉ số</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: ANALYSIS RESULT BEFORE ENTERING DAILY TRACKING */}
      {step === 3 && analysisPlan && (
        <div className="space-y-4">
          <section className="card p-5 bg-gradient-to-br from-teal-700 to-emerald-700 text-white border-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 px-2.5 py-1 rounded-full">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Kết quả phân tích cho {draftProfile.name}
              </span>
              <span className="text-xs font-bold bg-white/20 px-2.5 py-0.5 rounded-full">
                {GOAL_TYPE_META[goalType].shortLabel}
              </span>
            </div>

            <div>
              <div className="text-xs text-teal-100 font-medium">
                Ngân sách calo mục tiêu mỗi ngày
              </div>
              <div className="text-4xl font-extrabold tabular-nums tracking-tight mt-0.5">
                {formatNumber(analysisPlan.calories)}{" "}
                <span className="text-base font-semibold text-teal-100">kcal</span>
              </div>
              <div className="text-xs text-teal-50 mt-1">
                {analysisPlan.dailyDeltaKcal === 0
                  ? "Ăn ngang TDEE để giữ cân và ổn định năng lượng"
                  : `${formatSigned(analysisPlan.dailyDeltaKcal, "kcal/ngày")} so với TDEE (${formatNumber(
                      analysisPlan.tdee
                    )} kcal)`}
              </div>
            </div>

            {estimatedWeeks !== null && (
              <div className="rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold">
                Lộ trình dự kiến: ~{estimatedWeeks} tuần để từ {draftMetric.weightKg} kg →{" "}
                {draftGoal.targetWeightKg} kg ({draftGoal.weeklyRateKg} kg/tuần).
              </div>
            )}
          </section>

          {/* Body Metrics Breakdown */}
          <section className="card p-4 space-y-3">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              1. Đánh giá chỉ số cơ thể
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl bg-[#f5f7f3] p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">BMR nghỉ</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d]">
                  {formatNumber(analysisPlan.bmr)} kcal
                </div>
                <div className="text-[10px] text-[#6d7d76]">{analysisPlan.bmrFormula}</div>
              </div>
              <div className="rounded-xl bg-[#f5f7f3] p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">TDEE duy trì</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d]">
                  {formatNumber(analysisPlan.tdee)} kcal
                </div>
                <div className="text-[10px] text-[#6d7d76]">
                  {ACTIVITY_LEVELS[activityLevel].shortLabel}
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7f3] p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">Cơ nạc / Mỡ</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d]">
                  {draftMetric.leanBodyMassKg !== undefined
                    ? `${draftMetric.leanBodyMassKg} kg`
                    : `${draftMetric.weightKg} kg`}
                </div>
                <div className="text-[10px] text-[#6d7d76]">
                  {draftMetric.fatMassKg !== undefined
                    ? `Mỡ: ${draftMetric.fatMassKg} kg (${draftMetric.bodyFatPct}%)`
                    : "Chưa nhập BF%"}
                </div>
              </div>
              <div className="rounded-xl bg-[#f5f7f3] p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">BMI tham khảo</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d]">
                  {bmi}
                </div>
                <div className="text-[10px] text-[#6d7d76] truncate">{getBmiLabel(bmi)}</div>
              </div>
            </div>
          </section>

          {/* Macro & Meal Split */}
          <section className="card p-4 space-y-3">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              2. Đề xuất dinh dưỡng hàng ngày
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-center">
                <div className="text-[11px] font-bold text-sky-800">Đạm</div>
                <div className="text-xl font-extrabold tabular-nums text-sky-900">
                  {analysisPlan.proteinG}g
                </div>
                <div className="text-[11px] text-sky-700">{analysisPlan.proteinPct}% kcal</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-center">
                <div className="text-[11px] font-bold text-amber-800">Tinh bột</div>
                <div className="text-xl font-extrabold tabular-nums text-amber-900">
                  {analysisPlan.carbsG}g
                </div>
                <div className="text-[11px] text-amber-700">{analysisPlan.carbsPct}% kcal</div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-center">
                <div className="text-[11px] font-bold text-rose-800">Chất béo</div>
                <div className="text-xl font-extrabold tabular-nums text-rose-900">
                  {analysisPlan.fatG}g
                </div>
                <div className="text-[11px] text-rose-700">{analysisPlan.fatPct}% kcal</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-[#4d5d56] bg-[#f8faf7] rounded-xl px-3.5 py-2.5 border border-[#e8ede6]">
              <span>Chất xơ: <strong>{analysisPlan.fiberG}g/ngày</strong></span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-sky-500" />
                Nước uống: <strong>{(analysisPlan.waterMl / 1000).toFixed(1)} lít/ngày</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.values(analysisPlan.mealSplit).map((slot) => (
                <div
                  key={slot.label}
                  className="rounded-xl bg-[#f5f7f3] p-2.5 border border-[#e6ebe4]"
                >
                  <div className="text-xs font-bold text-[#16211d]">{slot.label}</div>
                  <div className="text-sm font-extrabold tabular-nums text-teal-700">
                    {slot.calories} kcal
                  </div>
                  <div className="text-[11px] text-[#5a6a63]">Đạm ~{slot.proteinG}g</div>
                </div>
              ))}
            </div>

            {analysisPlan.warnings.length > 0 && (
              <div className="space-y-2 pt-1">
                {analysisPlan.warnings.map((w, i) => (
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
          </section>

          {/* Actions */}
          <section className="space-y-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleComplete(false)}
              className="btn-primary w-full min-h-[50px] text-[15px]"
            >
              <span>{saving ? "Đang lưu lộ trình..." : "Hoàn tất & bắt đầu theo dõi ngay"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleComplete(true)}
                className="btn-secondary w-full text-xs"
              >
                <Camera className="w-4 h-4 text-teal-700" />
                <span>Lưu & chụp vóc dáng 3 mặt để gợi ý tập</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep(2)}
                className="btn-secondary w-full text-xs"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Chỉnh lại mục tiêu / tốc độ</span>
              </button>
            </div>

            <p className="text-[11px] text-[#73847c] text-center leading-relaxed px-2">
              Lưu ý: Kết quả phân tích mang tính tham khảo cho tập luyện cá nhân, không thay thế tư vấn y khoa. Bạn có thể chỉnh tay bất cứ lúc nào trong mục Mục tiêu.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
