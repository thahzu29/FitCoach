"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  Camera,
  Check,
  Columns2,
  Dumbbell,
  ImagePlus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/components/AppContext";
import {
  ACTIVITY_LEVELS,
  calculateBmi,
  getBmiLabel,
  syncBodyComposition,
} from "@/lib/nutrition";
import { formatNumber, formatViDate, formatViShortDate, makeId, todayISO } from "@/lib/format";
import { compressImageFile } from "@/lib/image";
import { analyzePhysiqueWithGemini } from "@/lib/gemini";
import type {
  ActivityLevel,
  BodyMetricEntry,
  Gender,
  PhysiqueRecord,
} from "@/lib/types";

type PlaneKey = "front" | "side" | "back";

const PLANES: Array<{ key: PlaneKey; label: string; tip: string }> = [
  { key: "front", label: "Trước (Front)", tip: "Đứng thẳng, thả lỏng tay hai bên, nhìn thẳng" },
  { key: "side", label: "Nghiêng (Side)", tip: "Chụp góc 90°, không ưỡn ngực hay hóp bụng" },
  { key: "back", label: "Sau (Back)", tip: "Đứng tự nhiên, ánh sáng đều sau lưng" },
];

function BodyContent() {
  const searchParams = useSearchParams();
  const {
    profile,
    settings,
    bodyMetrics,
    latestMetric,
    activeGoal,
    plan,
    physiqueRecords,
    saveProfile,
    saveBodyMetric,
    removeBodyMetric,
    savePhysiqueRecord,
    removePhysiqueRecord,
  } = useApp();

  const [tab, setTab] = useState<"metrics" | "physique">(
    searchParams.get("tab") === "physique" ? "physique" : "metrics"
  );

  // Profile form state
  const [name, setName] = useState(profile?.name ?? "");
  const [gender, setGender] = useState<Gender>(profile?.gender ?? "male");
  const [age, setAge] = useState(String(profile?.age ?? 26));
  const [heightCm, setHeightCm] = useState(String(profile?.heightCm ?? 170));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activityLevel ?? "moderate"
  );
  const [metricMsg, setMetricMsg] = useState("");

  // Metric entry state (syncs Fat kg <-> BF% automatically)
  const [date, setDate] = useState(todayISO());
  const [weightKg, setWeightKg] = useState(
    latestMetric ? String(latestMetric.weightKg) : ""
  );
  const [bodyFatPct, setBodyFatPct] = useState(
    latestMetric?.bodyFatPct !== undefined ? String(latestMetric.bodyFatPct) : ""
  );
  const [fatMassKg, setFatMassKg] = useState(
    latestMetric?.fatMassKg !== undefined ? String(latestMetric.fatMassKg) : ""
  );
  const [note, setNote] = useState("");
  const [hydratedProfile, setHydratedProfile] = useState(false);

  // Hydrate form fields once IndexedDB finishes loading
  useEffect(() => {
    if (!hydratedProfile && (profile || latestMetric)) {
      if (profile) {
        setName(profile.name ?? "");
        setGender(profile.gender);
        setAge(String(profile.age));
        setHeightCm(String(profile.heightCm));
        setActivityLevel(profile.activityLevel);
      }
      if (latestMetric) {
        setWeightKg(String(latestMetric.weightKg));
        setBodyFatPct(
          latestMetric.bodyFatPct !== undefined ? String(latestMetric.bodyFatPct) : ""
        );
        setFatMassKg(
          latestMetric.fatMassKg !== undefined ? String(latestMetric.fatMassKg) : ""
        );
      }
      setHydratedProfile(true);
    }
  }, [hydratedProfile, profile, latestMetric]);

  // Computed LBM preview
  const numWeight = Number(weightKg) || 0;
  const numBf = bodyFatPct !== "" ? Number(bodyFatPct) : undefined;
  const numFat = fatMassKg !== "" ? Number(fatMassKg) : undefined;
  const previewLbm =
    numWeight > 0 && numFat !== undefined && numFat <= numWeight
      ? Math.round((numWeight - numFat) * 10) / 10
      : undefined;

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

  const handleSaveMetrics = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weightKg);
    const h = Number(heightCm);
    const a = Number(age);
    if (!w || w <= 20 || w > 300 || !h || h < 100 || h > 240 || !a || a < 10 || a > 100) {
      setMetricMsg("Vui lòng nhập hợp lệ cân nặng (kg), chiều cao (cm) và tuổi.");
      return;
    }

    await saveProfile({
      name: name.trim() || "Bạn",
      gender,
      age: Math.round(a),
      heightCm: Math.round(h),
      activityLevel,
      updatedAt: new Date().toISOString(),
    });

    const comp = syncBodyComposition({
      weightKg: w,
      bodyFatPct: numBf,
      fatMassKg: numFat,
      changed: numBf !== undefined ? "bf" : numFat !== undefined ? "fat" : "weight",
    });

    const entry: BodyMetricEntry = {
      id: makeId("bm"),
      date,
      weightKg: Math.round(w * 10) / 10,
      bodyFatPct: comp.bodyFatPct,
      fatMassKg: comp.fatMassKg,
      leanBodyMassKg: comp.leanBodyMassKg,
      note: note.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await saveBodyMetric(entry);
    setNote("");
    setMetricMsg("Đã lưu hồ sơ & chỉ số cơ thể! BMR/TDEE và kế hoạch dinh dưỡng đã tự động cập nhật.");
  };

  const chartData = useMemo(
    () =>
      [...bodyMetrics]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((m) => ({
          date: formatViShortDate(m.date),
          weight: m.weightKg,
          bf: m.bodyFatPct ?? null,
        })),
    [bodyMetrics]
  );

  const bmi =
    latestMetric && profile ? calculateBmi(latestMetric.weightKg, profile.heightCm) : 0;

  // --- Physique 3-plane state ---
  const [pDate, setPDate] = useState(todayISO());
  const [photos, setPhotos] = useState<Partial<Record<PlaneKey, string>>>({});
  const [analyzing, setAnalyzing] = useState(false);
  const [pMsg, setPMsg] = useState<{ type: "ok" | "err" | "info"; text: string } | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [compareBeforeId, setCompareBeforeId] = useState<string | null>(null);
  const inputRefs = {
    front: useRef<HTMLInputElement | null>(null),
    side: useRef<HTMLInputElement | null>(null),
    back: useRef<HTMLInputElement | null>(null),
  };

  const activeRecord = useMemo(
    () => physiqueRecords.find((r) => r.id === selectedRecordId) ?? physiqueRecords[0] ?? null,
    [physiqueRecords, selectedRecordId]
  );

  const beforeRecord = useMemo(() => {
    if (compareBeforeId) {
      return physiqueRecords.find((r) => r.id === compareBeforeId) ?? null;
    }
    return physiqueRecords.length > 1 ? physiqueRecords[1] : null;
  }, [physiqueRecords, compareBeforeId]);

  const handlePhotoPick = async (plane: PlaneKey, file: File) => {
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 960,
        maxHeight: 1280,
        quality: 0.78,
      });
      setPhotos((prev) => ({ ...prev, [plane]: compressed }));
      setPMsg(null);
    } catch (err) {
      setPMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Không thể xử lý ảnh.",
      });
    }
  };

  const handleSavePhotosOnly = async () => {
    if (!photos.front && !photos.side && !photos.back) {
      setPMsg({ type: "err", text: "Hãy chụp hoặc chọn ít nhất 1 ảnh cơ thể." });
      return;
    }
    const rec: PhysiqueRecord = {
      id: makeId("phy"),
      date: pDate,
      frontPhotoDataUrl: photos.front,
      sidePhotoDataUrl: photos.side,
      backPhotoDataUrl: photos.back,
      weightKg: latestMetric?.weightKg,
      bodyFatPct: latestMetric?.bodyFatPct,
      createdAt: new Date().toISOString(),
    };
    await savePhysiqueRecord(rec);
    setSelectedRecordId(rec.id);
    setPhotos({});
    setPMsg({
      type: "ok",
      text: "Đã lưu bộ ảnh 3 mặt phẳng cục bộ trên thiết bị để đối chiếu trước/sau.",
    });
  };

  const handleAnalyzePhysique = async () => {
    if (!photos.front && !photos.side && !photos.back) {
      setPMsg({ type: "err", text: "Vui lòng chọn ít nhất 1 ảnh (khuyến nghị đủ 3 mặt phẳng)." });
      return;
    }
    if (!settings.geminiApiKey.trim()) {
      setPMsg({
        type: "info",
        text: "Bạn chưa nhập Gemini API Key trong Cài đặt. Vẫn có thể lưu bộ ảnh cục bộ trước, hoặc vào Cài đặt để bật phân tích AI.",
      });
      return;
    }

    setAnalyzing(true);
    setPMsg(null);
    try {
      const analysis = await analyzePhysiqueWithGemini({
        apiKey: settings.geminiApiKey,
        model: settings.geminiModel,
        frontPhotoDataUrl: photos.front,
        sidePhotoDataUrl: photos.side,
        backPhotoDataUrl: photos.back,
        weightKg: latestMetric?.weightKg,
        bodyFatPct: latestMetric?.bodyFatPct,
        heightCm: profile?.heightCm,
        gender: profile?.gender,
        goalType: activeGoal?.type,
      });

      const rec: PhysiqueRecord = {
        id: makeId("phy"),
        date: pDate,
        frontPhotoDataUrl: photos.front,
        sidePhotoDataUrl: photos.side,
        backPhotoDataUrl: photos.back,
        weightKg: latestMetric?.weightKg,
        bodyFatPct: latestMetric?.bodyFatPct,
        analysis,
        aiModel: settings.geminiModel,
        createdAt: new Date().toISOString(),
      };
      await savePhysiqueRecord(rec);
      setSelectedRecordId(rec.id);
      setPhotos({});
      setPMsg({
        type: "ok",
        text: "Đã phân tích vóc dáng 3 mặt phẳng và lưu báo cáo đề xuất tập luyện!",
      });
    } catch (err) {
      setPMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Phân tích hình thể thất bại.",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211d] tracking-tight">
          Cơ thể & Vóc dáng
        </h1>
        <p className="text-xs sm:text-sm text-[#5a6a63] mt-0.5">
          Theo dõi chỉ số nền tảng và chụp 3 mặt phẳng để định hướng tập luyện.
        </p>
      </div>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#e9eee7]">
        <button
          type="button"
          onClick={() => setTab("metrics")}
          className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            tab === "metrics"
              ? "bg-white text-teal-700 shadow-xs"
              : "text-[#5a6a63] hover:text-[#16211d]"
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Chỉ số cơ thể</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("physique")}
          className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            tab === "physique"
              ? "bg-white text-teal-700 shadow-xs"
              : "text-[#5a6a63] hover:text-[#16211d]"
          }`}
        >
          <Camera className="w-4 h-4" />
          <span>Vóc dáng 3 mặt</span>
        </button>
      </div>

      {tab === "metrics" ? (
        <div className="space-y-4">
          {/* Quick Insight Cards */}
          {latestMetric && plan && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="card p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">Cân nặng / BF%</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d] mt-0.5">
                  {latestMetric.weightKg} kg
                </div>
                <div className="text-[11px] text-teal-700 font-semibold">
                  {latestMetric.bodyFatPct !== undefined ? `${latestMetric.bodyFatPct}% BF` : "Chưa nhập BF%"}
                </div>
              </div>
              <div className="card p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">Cơ nạc (LBM)</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d] mt-0.5">
                  {latestMetric.leanBodyMassKg !== undefined
                    ? `${latestMetric.leanBodyMassKg} kg`
                    : "—"}
                </div>
                <div className="text-[11px] text-[#6d7d76]">
                  Mỡ: {latestMetric.fatMassKg !== undefined ? `${latestMetric.fatMassKg} kg` : "—"}
                </div>
              </div>
              <div className="card p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">BMR / TDEE</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d] mt-0.5">
                  {formatNumber(plan.bmr)} / {formatNumber(plan.tdee)}
                </div>
                <div className="text-[11px] text-[#6d7d76]">{plan.bmrFormula}</div>
              </div>
              <div className="card p-3">
                <div className="text-[11px] font-semibold text-[#5a6a63]">BMI tham khảo</div>
                <div className="text-base font-extrabold tabular-nums text-[#16211d] mt-0.5">
                  {bmi}
                </div>
                <div className="text-[11px] text-[#6d7d76] truncate">{getBmiLabel(bmi)}</div>
              </div>
            </div>
          )}

          {/* Entry Form */}
          <form onSubmit={handleSaveMetrics} className="card p-4 sm:p-5 space-y-4">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Cập nhật hồ sơ & chỉ số mới
            </h2>

            {metricMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{metricMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#33423b] block mb-1">
                  Tên gọi cá nhân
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
                  Ngày đo
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-[#33423b] block mb-1">
                  Giới tính
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="input-field px-2.5"
                >
                  <option value="male">Nam</option>
                  <option value="female">Nữ</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#33423b] block mb-1">
                  Tuổi
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#33423b] block mb-1">
                  Cao (cm)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Mức độ vận động (tính TDEE)
              </label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="input-field"
              >
                {(Object.keys(ACTIVITY_LEVELS) as ActivityLevel[]).map((key) => (
                  <option key={key} value={key}>
                    {ACTIVITY_LEVELS[key].label} (×{ACTIVITY_LEVELS[key].factor})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#6d7d76] mt-1">
                {ACTIVITY_LEVELS[activityLevel].desc}
              </p>
            </div>

            <div className="pt-3 border-t border-[#eef2ec] space-y-3">
              <div className="text-xs font-bold text-teal-800">
                Thành phần cơ thể (Fat kg ↔ Body Fat % tự động đồng bộ)
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="text-xs font-semibold text-[#33423b] block mb-1">
                    Cân nặng (kg) *
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    required
                    value={weightKg}
                    onChange={(e) => handleWeightChange(e.target.value)}
                    placeholder="72.5"
                    className="input-field font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#33423b] block mb-1">
                    Body Fat (%)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={bodyFatPct}
                    onChange={(e) => handleBfChange(e.target.value)}
                    placeholder="18.5"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#33423b] block mb-1">
                    Khối mỡ (kg)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={fatMassKg}
                    onChange={(e) => handleFatChange(e.target.value)}
                    placeholder="13.4"
                    className="input-field"
                  />
                </div>
              </div>
              {previewLbm !== undefined && (
                <div className="text-xs text-teal-800 bg-teal-50 rounded-xl px-3 py-2 font-semibold">
                  Khối lượng cơ nạc ước tính (LBM): {previewLbm} kg → dùng công thức Katch-McArdle chính xác hơn.
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-[#33423b] block mb-1">
                Ghi chú lần đo (tùy chọn)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="vd: Đo buổi sáng sau khi thức dậy, máy InBody"
                className="input-field"
              />
            </div>

            <button type="submit" className="btn-primary w-full sm:w-auto">
              <Check className="w-4 h-4" />
              <span>Lưu chỉ số cơ thể</span>
            </button>
          </form>

          {/* Weight & Body Fat Trend Chart */}
          {chartData.length >= 2 && (
            <section className="card p-4 space-y-2">
              <h2 className="font-bold text-[15px] text-[#16211d]">
                Biểu đồ cân nặng theo thời gian
              </h2>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e9eee7" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#5a6a63" }} />
                    <YAxis
                      domain={["auto", "auto"]}
                      tick={{ fontSize: 11, fill: "#5a6a63" }}
                    />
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
                      stroke="#0f766e"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#0f766e" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Metric History List */}
          <section className="card p-4 space-y-2.5">
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Lịch sử đo ({bodyMetrics.length})
            </h2>
            {bodyMetrics.length === 0 ? (
              <p className="text-xs text-[#6d7d76] py-3 text-center">
                Chưa có bản ghi nào. Lưu chỉ số đầu tiên ở trên để bắt đầu theo dõi.
              </p>
            ) : (
              <div className="divide-y divide-[#eef2ec]">
                {bodyMetrics.map((m) => (
                  <div
                    key={m.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#16211d] tabular-nums">
                        <span>{m.weightKg} kg</span>
                        {m.bodyFatPct !== undefined && (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">
                            {m.bodyFatPct}% BF
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5a6a63]">
                        {formatViDate(m.date)}
                        {m.fatMassKg !== undefined && ` · Mỡ ${m.fatMassKg}kg`}
                        {m.leanBodyMassKg !== undefined && ` · Nạc ${m.leanBodyMassKg}kg`}
                        {m.note ? ` · ${m.note}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa lần đo ngày ${formatViDate(m.date)}?`)) {
                          removeBodyMetric(m.id);
                        }
                      }}
                      aria-label="Xóa lần đo"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#8fa098] hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        /* TAB 2: 3-PLANE PHYSIQUE ANALYSIS */
        <div className="space-y-4">
          <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 text-xs text-teal-900 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              <strong>Riêng tư & chuẩn chụp:</strong> Nên chụp cùng 1 góc đèn, khoảng cách 2m, tư thế thả lỏng. Ảnh được nén và chỉ lưu trong máy bạn — chỉ gửi lên Gemini AI khi bạn bấm <strong>Phân tích AI</strong>.
              {!settings.geminiApiKey && (
                <>
                  {" "}
                  <Link href="/settings" className="underline font-bold">
                    Nhập API Key tại Cài đặt
                  </Link>{" "}
                  để kích hoạt phân tích AI thật.
                </>
              )}
            </span>
          </div>

          <section className="card p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-bold text-[15px] text-[#16211d]">
                Chụp bộ ảnh 3 mặt phẳng
              </h2>
              <input
                type="date"
                value={pDate}
                onChange={(e) => setPDate(e.target.value)}
                className="input-field sm:w-44 min-h-[38px] text-xs"
              />
            </div>

            {pMsg && (
              <div
                className={`rounded-xl p-3 text-xs font-semibold border ${
                  pMsg.type === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : pMsg.type === "info"
                    ? "bg-sky-50 border-sky-200 text-sky-800"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                {pMsg.text}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {PLANES.map((p) => {
                const preview = photos[p.key];
                return (
                  <div key={p.key} className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => inputRefs[p.key].current?.click()}
                      className="w-full aspect-[3/4] rounded-2xl border-2 border-dashed border-[#cbd5c9] bg-[#f8faf7] hover:border-teal-400 overflow-hidden flex flex-col items-center justify-center p-2 text-center relative cursor-pointer transition-colors"
                    >
                      {preview ? (
                        <img
                          src={preview}
                          alt={p.label}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          <ImagePlus className="w-6 h-6 text-teal-700 mb-1" />
                          <span className="text-[11px] font-bold text-[#16211d] leading-tight">
                            {p.label}
                          </span>
                          <span className="text-[10px] text-[#6d7d76] mt-1 leading-tight hidden sm:block">
                            {p.tip}
                          </span>
                        </>
                      )}
                    </button>
                    <div className="flex items-center justify-between gap-1 px-0.5">
                      <span className="text-[11px] font-semibold text-[#33423b] truncate">
                        {p.label.split(" ")[0]}
                      </span>
                      {preview && (
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => ({ ...prev, [p.key]: undefined }))
                          }
                          className="text-[10px] font-bold text-rose-600 cursor-pointer"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                    <input
                      ref={inputRefs[p.key]}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handlePhotoPick(p.key, f);
                        e.target.value = "";
                      }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyzePhysique}
                className="btn-primary w-full"
              >
                <Sparkles className="w-4 h-4" />
                <span>{analyzing ? "Đang phân tích 3 mặt..." : "Phân tích AI & đề xuất tập"}</span>
              </button>
              <button
                type="button"
                onClick={handleSavePhotosOnly}
                className="btn-secondary w-full"
              >
                <Upload className="w-4 h-4" />
                <span>Chỉ lưu bộ ảnh đối chiếu</span>
              </button>
            </div>
          </section>

          {/* Saved History & Analysis Report */}
          {physiqueRecords.length > 0 && (
            <section className="card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-[15px] text-[#16211d]">
                  Lịch sử phân tích ({physiqueRecords.length})
                </h2>
                <select
                  value={activeRecord?.id ?? ""}
                  onChange={(e) => setSelectedRecordId(e.target.value)}
                  className="input-field w-auto min-h-[36px] py-1 text-xs"
                >
                  {physiqueRecords.map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatViDate(r.date)}
                      {r.weightKg ? ` (${r.weightKg}kg)` : ""}
                      {r.analysis ? " · Có AI" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {activeRecord && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {PLANES.map((p) => {
                      const img =
                        p.key === "front"
                          ? activeRecord.frontPhotoDataUrl
                          : p.key === "side"
                          ? activeRecord.sidePhotoDataUrl
                          : activeRecord.backPhotoDataUrl;
                      return (
                        <div key={p.key} className="space-y-1">
                          <div className="aspect-[3/4] rounded-xl bg-[#f0f3ee] overflow-hidden border border-[#e3e8df] flex items-center justify-center">
                            {img ? (
                              <img
                                src={img}
                                alt={p.label}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-[11px] text-[#8fa098]">Chưa có ảnh</span>
                            )}
                          </div>
                          <div className="text-[11px] font-semibold text-center text-[#5a6a63]">
                            {p.label.split(" ")[0]}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeRecord.analysis ? (
                    <div className="space-y-3 pt-2 border-t border-[#eef2ec]">
                      <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-extrabold text-teal-800 uppercase tracking-wide">
                            Nhận định tổng quan
                          </span>
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white text-teal-700 border border-teal-200">
                            Ước tính BF: {activeRecord.analysis.estimatedBfRange}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#16211d] leading-relaxed">
                          {activeRecord.analysis.summary}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="rounded-xl bg-[#f5f7f3] p-3">
                          <div className="text-xs font-bold text-emerald-700 mb-1">
                            Điểm mạnh
                          </div>
                          <ul className="text-xs text-[#2d3b35] space-y-1 list-disc pl-4">
                            {activeRecord.analysis.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-xl bg-[#f5f7f3] p-3">
                          <div className="text-xs font-bold text-amber-700 mb-1">
                            Vùng nên ưu tiên
                          </div>
                          <ul className="text-xs text-[#2d3b35] space-y-1 list-disc pl-4">
                            {activeRecord.analysis.focusAreas.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {activeRecord.analysis.postureNotes.length > 0 && (
                        <div className="rounded-xl bg-[#f8faf7] border border-[#e6ebe4] p-3">
                          <div className="text-xs font-bold text-[#33423b] mb-1">
                            Ghi chú tư thế (từ góc nghiêng & sau)
                          </div>
                          <ul className="text-xs text-[#4d5d56] space-y-1 list-disc pl-4">
                            {activeRecord.analysis.postureNotes.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="rounded-xl border border-teal-200 p-3.5 space-y-2.5">
                        <div className="flex items-center gap-2 text-sm font-bold text-teal-800">
                          <Dumbbell className="w-4 h-4" />
                          <span>Đề xuất lịch tập: {activeRecord.analysis.recommendedSplit}</span>
                        </div>
                        <div className="space-y-2">
                          {activeRecord.analysis.weeklyPlan.map((d, i) => (
                            <div key={i} className="rounded-lg bg-[#f5f7f3] p-2.5">
                              <div className="text-xs font-bold text-[#16211d]">
                                {d.day}{" "}
                                <span className="font-medium text-[#5a6a63]">
                                  — {d.focus}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#4d5d56] mt-0.5">
                                {d.keyExercises.join(" · ")}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {activeRecord.analysis.nutritionAdvice && (
                        <div className="text-xs text-[#33423b] bg-amber-50/60 border border-amber-200 rounded-xl p-3">
                          <strong>Đồng bộ dinh dưỡng:</strong> {activeRecord.analysis.nutritionAdvice}
                        </div>
                      )}

                      <p className="text-[11px] text-[#73847c] italic">
                        {activeRecord.analysis.confidenceNote}
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#6d7d76] text-center py-2">
                      Bộ ảnh này được lưu để đối chiếu (chưa có phân tích AI).
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Xóa bộ ảnh ngày ${formatViDate(activeRecord.date)}?`)) {
                          removePhysiqueRecord(activeRecord.id);
                        }
                      }}
                      className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa bộ ảnh này
                    </button>
                  </div>
                </div>
              )}

              {/* Before / After Comparison when >= 2 records exist */}
              {physiqueRecords.length >= 2 && activeRecord && beforeRecord && (
                <div className="pt-4 border-t border-[#e3e8df] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#16211d] flex items-center gap-1.5">
                      <Columns2 className="w-4 h-4 text-teal-700" />
                      So sánh mặt trước Trước / Sau
                    </div>
                    <select
                      value={beforeRecord.id}
                      onChange={(e) => setCompareBeforeId(e.target.value)}
                      className="input-field w-auto min-h-[34px] py-0.5 text-xs"
                    >
                      {physiqueRecords.map((r) => (
                        <option key={r.id} value={r.id}>
                          Mốc cũ: {formatViDate(r.date)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { label: `Trước (${formatViDate(beforeRecord.date)})`, rec: beforeRecord },
                      { label: `Sau (${formatViDate(activeRecord.date)})`, rec: activeRecord },
                    ].map((side) => (
                      <div key={side.label} className="space-y-1">
                        <div className="aspect-[3/4] rounded-xl overflow-hidden bg-[#f0f3ee] border border-[#e3e8df] flex items-center justify-center">
                          {side.rec.frontPhotoDataUrl ? (
                            <img
                              src={side.rec.frontPhotoDataUrl}
                              alt={side.label}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] text-[#8fa098]">Không có ảnh trước</span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-center text-[#4d5d56]">
                          {side.label}
                          {side.rec.weightKg ? ` · ${side.rec.weightKg}kg` : ""}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default function BodyPage() {
  return (
    <Suspense fallback={<div className="card p-6 text-sm text-[#5a6a63]">Đang tải chỉ số cơ thể...</div>}>
      <BodyContent />
    </Suspense>
  );
}
