"use client";

import { useEffect } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[error-boundary]", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-5">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200/80">
        <AlertCircle className="mx-auto size-10 text-red-500" />
        <h1 className="mt-3 text-lg font-semibold text-ink-900">오류가 발생했습니다</h1>
        <p className="mt-1 text-sm text-ink-500">
          잠시 후 다시 시도해주세요. 문제가 계속되면 새로고침하세요.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <RefreshCw className="size-4" aria-hidden />
          다시 시도
        </button>
      </div>
    </div>
  );
}
