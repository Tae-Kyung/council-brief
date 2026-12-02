"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ko">
      <body className="flex min-h-dvh items-center justify-center bg-slate-50 px-5">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200/80">
          <h1 className="text-lg font-semibold text-slate-900">시스템 오류</h1>
          <p className="mt-1 text-sm text-slate-500">
            예상치 못한 오류가 발생했습니다. 페이지를 새로고침해주세요.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            새로고침
          </button>
        </div>
      </body>
    </html>
  );
}
