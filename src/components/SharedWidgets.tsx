"use client";

import React from "react";
import { GRADE_STYLE } from "@/lib/meal-scoring";
import type { MealGrade } from "@/lib/types";

export function ScoreBadge({
  score,
  grade,
  size = "md",
}: {
  score: number;
  grade: MealGrade;
  size?: "sm" | "md" | "lg";
}) {
  const style = GRADE_STYLE[grade];
  if (size === "sm") {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${style.badge}`}
      >
        <span>{grade}</span>
        <span className="opacity-90">{score}</span>
      </span>
    );
  }
  if (size === "lg") {
    return (
      <div className="flex items-center gap-2.5">
        <span
          className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl font-extrabold shadow-xs ${style.badge}`}
        >
          {grade}
        </span>
        <div className="leading-tight">
          <div className="text-lg font-extrabold text-[#16211d]">
            {score}
            <span className="text-xs font-semibold text-[#5a6a63]">/100</span>
          </div>
          <div className={`text-xs font-semibold ${style.text}`}>{style.label}</div>
        </div>
      </div>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${style.badge}`}
    >
      <span>Hạng {grade}</span>
      <span className="bg-white/20 px-1.5 py-0.2 rounded-full text-[11px]">{score}đ</span>
    </span>
  );
}

export function MacroBar({
  label,
  value,
  target,
  unit = "g",
  colorClass,
}: {
  label: string;
  value: number;
  target: number;
  unit?: string;
  colorClass: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const over = target > 0 && value > target;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-[#2d3b35]">{label}</span>
        <span className="tabular-nums text-[#5a6a63]">
          <strong className={over ? "text-amber-700" : "text-[#16211d]"}>
            {Math.round(value)}
          </strong>
          /{Math.round(target)}
          {unit}
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-[#edf1eb] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            over ? "bg-amber-500" : colorClass
          }`}
          style={{ width: `${Math.max(value > 0 ? 4 : 0, pct)}%` }}
        />
      </div>
    </div>
  );
}

export function CalorieRing({
  consumed,
  target,
}: {
  consumed: number;
  target: number;
}) {
  const size = 148;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = target > 0 ? Math.min(1, Math.max(0, consumed / target)) : 0;
  const dashOffset = circumference * (1 - ratio);
  const diff = Math.round(consumed - target);
  const isOver = diff > 0;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e9eee7"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isOver ? "#ea580c" : "#0f766e"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-[11px] font-semibold text-[#5a6a63] uppercase tracking-wide">
          {isOver ? "Vượt mục tiêu" : "Còn lại"}
        </span>
        <span
          className={`text-2xl font-extrabold tabular-nums leading-tight mt-0.5 ${
            isOver ? "text-orange-600" : "text-[#16211d]"
          }`}
        >
          {Math.abs(diff).toLocaleString("vi-VN")}
        </span>
        <span className="text-[11px] font-medium text-[#5a6a63]">
          kcal / {Math.round(target).toLocaleString("vi-VN")}
        </span>
      </div>
    </div>
  );
}
