"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Trash2,
  Upload,
  FlaskConical,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { exportBackup } from "@/lib/db";
import { testGeminiConnection } from "@/lib/gemini";
import { buildSampleBackup } from "@/lib/sample-data";
import type { BackupPayload } from "@/lib/types";

export default function SettingsPage() {
  const {
    settings,
    bodyMetrics,
    goals,
    meals,
    physiqueRecords,
    saveSettings,
    restoreFromBackup,
    wipeAllData,
  } = useApp();

  const [apiKey, setApiKey] = useState(settings.geminiApiKey);
  const [model, setModel] = useState(settings.geminiModel || "gemini-2.5-flash");
  const [showKey, setShowKey] = useState(false);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setApiKey(settings.geminiApiKey);
    setModel(settings.geminiModel || "gemini-2.5-flash");
  }, [settings.geminiApiKey, settings.geminiModel]);

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSettings({
      ...settings,
      geminiApiKey: apiKey.trim(),
      geminiModel: model,
      updatedAt: new Date().toISOString(),
    });
    setStatusMsg({
      type: "ok",
      text: "Đã lưu Gemini API Key cục bộ trên trình duyệt của bạn.",
    });
  };

  const handleTestKey = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      const msg = await testGeminiConnection(apiKey.trim(), model);
      await saveSettings({
        ...settings,
        geminiApiKey: apiKey.trim(),
        geminiModel: model,
        updatedAt: new Date().toISOString(),
      });
      setStatusMsg({ type: "ok", text: msg });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Không thể kết nối Gemini API.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleExport = async () => {
    try {
      const payload = await exportBackup(includePhotos);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fitcoach-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg({
        type: "ok",
        text: `Đã xuất file sao lưu (${includePhotos ? "kèm ảnh" : "chỉ số liệu"}).`,
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Lỗi khi xuất sao lưu.",
      });
    }
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as BackupPayload;
      await restoreFromBackup(payload);
      setStatusMsg({
        type: "ok",
        text: "Khôi phục dữ liệu từ bản sao lưu thành công!",
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "File sao lưu không hợp lệ.",
      });
    }
  };

  const handleLoadSample = async () => {
    if (
      (bodyMetrics.length > 0 || meals.length > 0) &&
      !window.confirm(
        "Dữ liệu mẫu sẽ thay thế dữ liệu hiện tại trong trình duyệt. Tiếp tục?"
      )
    ) {
      return;
    }
    await restoreFromBackup(buildSampleBackup());
    setStatusMsg({
      type: "ok",
      text: "Đã nạp dữ liệu mẫu (14 ngày bữa ăn, 5 lần đo chỉ số, 3 mục tiêu).",
    });
  };

  const handleWipeAll = async () => {
    if (
      !window.confirm(
        "Cảnh báo: Thao tác này sẽ xóa toàn bộ dữ liệu cá nhân (chỉ số, ảnh, bữa ăn, mục tiêu). Hãy xuất sao lưu trước nếu cần. Tiếp tục xóa?"
      )
    ) {
      return;
    }
    await wipeAllData();
    setApiKey("");
    setStatusMsg({ type: "ok", text: "Đã xóa toàn bộ dữ liệu cục bộ." });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#16211d] tracking-tight">
          Cài đặt & Sao lưu
        </h1>
        <p className="text-xs sm:text-sm text-[#5a6a63] mt-0.5">
          Quản lý Gemini API Key cá nhân và sao lưu dữ liệu IndexedDB.
        </p>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border flex items-center gap-2 ${
            statusMsg.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {statusMsg.type === "ok" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* Gemini API Key Section */}
      <form onSubmit={handleSaveKey} className="card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Gemini Vision API Key
            </h2>
            <p className="text-xs text-[#5a6a63] mt-0.5">
              Dùng để phân tích thật ảnh vóc dáng 3 mặt phẳng và ảnh bữa ăn. Key chỉ lưu trên thiết bị này.
            </p>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#33423b] block mb-1">
            API Key (Google AI Studio)
          </label>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza..."
              className="input-field pr-11 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? "Ẩn key" : "Hiện key"}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#5a6a63] hover:bg-[#eef2ec] cursor-pointer"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#33423b] block mb-1">
            Model Gemini
          </label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="input-field"
          >
            <option value="gemini-2.5-flash">gemini-2.5-flash (Khuyến nghị)</option>
            <option value="gemini-2.0-flash">gemini-2.0-flash</option>
            <option value="gemini-2.5-pro">gemini-2.5-pro (Chi tiết hơn)</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary text-xs px-4">
            Lưu API Key
          </button>
          <button
            type="button"
            disabled={testing || !apiKey.trim()}
            onClick={handleTestKey}
            className="btn-secondary text-xs px-4 disabled:opacity-50"
          >
            {testing ? "Đang kiểm tra..." : "Kiểm tra kết nối"}
          </button>
        </div>

        <div className="rounded-xl bg-[#f5f7f3] p-3 text-[11px] text-[#5a6a63] flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <span className="leading-relaxed">
            Quyền riêng tư: Ảnh cơ thể và bữa ăn được nén và lưu cục bộ trong IndexedDB. Ứng dụng <strong>chỉ</strong> gửi ảnh lên Gemini API khi bạn chủ động bấm nút &ldquo;Phân tích&rdquo;. API Key không được ghi vào file sao lưu JSON.
          </span>
        </div>
      </form>

      {/* Backup & Restore */}
      <section className="card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
            <Database className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Sao lưu & Khôi phục (JSON)
            </h2>
            <p className="text-xs text-[#5a6a63] mt-0.5">
              Hiện có: {bodyMetrics.length} lần đo · {goals.length} mục tiêu · {meals.length} bữa ăn · {physiqueRecords.length} bộ ảnh vóc dáng.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#33423b] cursor-pointer">
          <input
            type="checkbox"
            checked={includePhotos}
            onChange={(e) => setIncludePhotos(e.target.checked)}
            className="w-4 h-4 accent-teal-700"
          />
          Bao gồm ảnh đã nén trong file sao lưu
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button type="button" onClick={handleExport} className="btn-primary w-full text-sm">
            <Download className="w-4 h-4" />
            <span>Xuất sao lưu (.json)</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary w-full text-sm"
          >
            <Upload className="w-4 h-4" />
            <span>Khôi phục từ file</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImport(file);
              e.target.value = "";
            }}
          />
        </div>
      </section>

      {/* Sample data helper */}
      <section className="card p-4 sm:p-5 space-y-3">
        <div className="flex items-start gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <FlaskConical className="w-4 h-4" />
          </span>
          <div>
            <h2 className="font-bold text-[15px] text-[#16211d]">
              Dữ liệu mẫu để xem thử
            </h2>
            <p className="text-xs text-[#5a6a63] mt-0.5">
              Nạp nhanh 14 ngày nhật ký mẫu, lịch sử cân nặng và mục tiêu để trải nghiệm biểu đồ & thang điểm trước khi dùng thật.
            </p>
          </div>
        </div>
        <button type="button" onClick={handleLoadSample} className="btn-secondary text-xs">
          Nạp dữ liệu mẫu
        </button>
      </section>

      {/* Danger zone */}
      <section className="card p-4 sm:p-5 border-rose-200 bg-rose-50/30 space-y-2.5">
        <h2 className="font-bold text-sm text-rose-800">Vùng xóa dữ liệu</h2>
        <p className="text-xs text-rose-700">
          Xóa sạch toàn bộ dữ liệu trên trình duyệt này. Nên xuất sao lưu JSON trước.
        </p>
        <button
          type="button"
          onClick={handleWipeAll}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>Xóa toàn bộ dữ liệu</span>
        </button>
      </section>
    </div>
  );
}
