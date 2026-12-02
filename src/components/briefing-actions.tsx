"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Trash2, Loader2 } from "lucide-react";

type Props = {
  briefingId: string;
  status: string;
};

export default function BriefingActions({ briefingId, status }: Props) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegenerate = useCallback(async () => {
    if (status !== "extracted" && status !== "ready") return;
    setRegenerating(true);
    setError(null);

    try {
      const res = await fetch(`/api/briefings/${briefingId}/generate`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message ?? "재생성 실패");
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "재생성 중 오류 발생");
    } finally {
      setRegenerating(false);
    }
  }, [briefingId, status, router]);

  const handleDelete = useCallback(async () => {
    setDeleting(true);
    setError(null);

    try {
      const res = await fetch(`/api/briefings/${briefingId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error?.message ?? "삭제 실패");
      }
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "삭제 중 오류 발생");
      setDeleting(false);
      setConfirmDelete(false);
    }
  }, [briefingId, router]);

  return (
    <div className="no-print">
      {/* 삭제 확인 모달 */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-ink-900">브리핑을 삭제하시겠습니까?</h3>
            <p className="mt-2 text-sm text-ink-500">
              삭제하면 추출된 텍스트와 생성된 브리핑이 모두 사라지며 복구할 수 없습니다.
            </p>
            {error && (
              <p className="mt-2 text-xs text-red-600">{error}</p>
            )}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-ink-700 hover:bg-slate-50"
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    삭제 중...
                  </>
                ) : (
                  "삭제"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 액션 버튼 */}
      <div className="flex gap-2">
        {(status === "extracted" || status === "ready") && (
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenerating}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium text-ink-700 hover:bg-slate-50 disabled:opacity-50"
            aria-label="브리핑 재생성"
          >
            {regenerating ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                재생성 중...
              </>
            ) : (
              <>
                <RefreshCw className="size-3.5" aria-hidden />
                재생성
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 px-3 py-2.5 text-xs font-medium text-red-600 hover:bg-red-50"
          aria-label="브리핑 삭제"
        >
          <Trash2 className="size-3.5" aria-hidden />
          삭제
        </button>
      </div>

      {error && !confirmDelete && (
        <p className="mt-2 text-xs text-red-600">{error}</p>
      )}
    </div>
  );
}
