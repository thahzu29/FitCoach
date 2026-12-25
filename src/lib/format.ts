import { format, parseISO } from "date-fns";
import { vi } from "date-fns/locale";

export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function nowTimeHHmm(): string {
  return format(new Date(), "HH:mm");
}

export function formatViDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "dd/MM/yyyy", { locale: vi });
  } catch {
    return dateStr;
  }
}

export function formatViDateLong(dateStr: string): string {
  try {
    const today = todayISO();
    if (dateStr === today) {
      return `Hôm nay, ${format(parseISO(dateStr), "dd/MM", { locale: vi })}`;
    }
    return format(parseISO(dateStr), "EEEE, dd/MM/yyyy", { locale: vi });
  } catch {
    return dateStr;
  }
}

export function formatViShortDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), "dd/MM", { locale: vi });
  } catch {
    return dateStr;
  }
}

export function formatSigned(val: number, unit = ""): string {
  const rounded = Math.round(val);
  const prefix = rounded > 0 ? "+" : "";
  return `${prefix}${rounded.toLocaleString("vi-VN")}${unit ? ` ${unit}` : ""}`;
}

export function formatNumber(val: number): string {
  return Math.round(val).toLocaleString("vi-VN");
}

export function makeId(prefix = "id"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
