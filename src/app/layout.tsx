import type { Metadata, Viewport } from "next";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  title: {
    default: "의정브리프 | 상임위·예산서 10분 AI 브리핑",
    template: "%s | 의정브리프",
  },
  description:
    "수백 쪽 예산서와 행감자료를 10분 안에. 핵심 쟁점 3가지, 전년 대비 예산 증감, 타 지자체 체크포인트, 송곳 질의 5개를 카드로 정리합니다.",
  applicationName: "의정브리프",
  metadataBase: new URL(appUrl),
  openGraph: {
    title: "의정브리프 — 상임위·예산서 10분 AI 브리핑",
    description: "회의 직전 3분, 카드 4장으로 끝내는 의정 자료 검토.",
    siteName: "의정브리프",
    locale: "ko_KR",
    type: "website",
  },
  robots: {
    // 의정 자료는 개인 작업 공간이므로 검색 노출을 막는다.
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
