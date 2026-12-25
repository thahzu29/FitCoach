import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/components/AppContext";
import { AppShell } from "@/components/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "FitCoach Personal — Theo dõi Macro & Thể hình",
  description:
    "Ứng dụng cá nhân mobile-first theo dõi chỉ số cơ thể, phân tích vóc dáng 3 mặt phẳng, mục tiêu, macro và chấm điểm bữa ăn.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body>
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
