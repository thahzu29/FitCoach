"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Home,
  Settings,
  Target,
  Utensils,
  Sparkles,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Tổng quan", icon: Home },
  { href: "/body", label: "Chỉ số", icon: Activity },
  { href: "/meals", label: "Bữa ăn", icon: Utensils },
  { href: "/goals", label: "Mục tiêu", icon: Target },
  { href: "/summary", label: "Tổng kết", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f3]">
      {/* Top header */}
      <header className="sticky top-0 z-30 bg-[#f5f7f3]/92 backdrop-blur-md border-b border-[#e3e8df]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0 leading-tight">
              <div className="font-bold text-[15px] tracking-tight text-[#16211d] truncate">
                FitCoach
              </div>
              <div className="text-[11px] text-[#5a6a63] font-medium">
                Personal V1
              </div>
            </div>
          </Link>

          {/* Desktop inline nav */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Điều hướng chính">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
                    active
                      ? "bg-teal-700 text-white"
                      : "text-[#4a5a53] hover:bg-[#e8eee6] hover:text-[#16211d]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <Link
            href="/settings"
            aria-label="Cài đặt & sao lưu"
            className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-colors shrink-0 ${
              pathname.startsWith("/settings")
                ? "bg-teal-700 text-white border-teal-700"
                : "bg-white text-[#4a5a53] border-[#e3e8df] hover:bg-[#eef2ec]"
            }`}
          >
            <Settings className="w-5 h-5" />
          </Link>
        </div>
      </header>

      {/* Main page content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 pt-4 pb-24 md:pb-10">
        {children}
      </main>

      {/* Mobile bottom navigation bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#e3e8df] safe-bottom"
        aria-label="Thanh điều hướng dưới"
      >
        <div className="grid grid-cols-5 max-w-lg mx-auto px-1 pt-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center min-h-[52px] rounded-xl transition-colors ${
                  active ? "text-teal-700 font-semibold" : "text-[#63726b] font-medium"
                }`}
              >
                <span
                  className={`flex items-center justify-center w-9 h-7 rounded-full mb-0.5 transition-colors ${
                    active ? "bg-teal-50 text-teal-700" : ""
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.4 : 1.9} />
                </span>
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
