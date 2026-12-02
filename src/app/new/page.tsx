import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import UploadForm from "@/components/upload-form";

export const metadata: Metadata = {
  title: "새 브리핑",
};

export default function NewBriefingPage() {
  return (
    <div className="min-h-dvh bg-slate-50">
      {/* 상단 바 */}
      <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center gap-3 px-5 py-3">
          <Link
            href="/"
            className="flex size-8 items-center justify-center rounded-lg hover:bg-slate-100"
            aria-label="홈으로"
          >
            <ArrowLeft className="size-4 text-ink-700" />
          </Link>
          <h1 className="text-base font-semibold text-ink-900">새 브리핑</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-5 pb-16 pt-6">
        <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
          <p className="mb-4 text-sm text-ink-500">
            상임위·회의 정보를 입력하고 예산서 PDF를 올리면, 60초 안에 브리핑 카드가 생성됩니다.
          </p>
          <UploadForm />
        </div>

        <p className="mt-4 text-center text-xs text-ink-500">
          PDF · 최대 20MB · 300쪽 이하 · 텍스트 PDF만 지원 (스캔본 제외)
        </p>
      </main>
    </div>
  );
}
