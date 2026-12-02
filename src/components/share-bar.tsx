"use client";

import { useState, useCallback } from "react";
import { Copy, Share2, Link2, Check } from "lucide-react";
import type { BriefingData } from "@/lib/briefing-schema";
import { buildShareText } from "@/lib/share";

type Props = {
  briefing: BriefingData;
  meta: { title: string; committeeName: string; meetingDate: string };
  briefingUrl: string;
};

type ToastState = { show: boolean; message: string; success: boolean };

export default function ShareBar({ briefing, meta, briefingUrl }: Props) {
  const [toast, setToast] = useState<ToastState>({ show: false, message: "", success: true });

  const showToast = useCallback((message: string, success: boolean) => {
    setToast({ show: true, message, success });
    setTimeout(() => setToast((t) => ({ ...t, show: false })), 2500);
  }, []);

  const handleCopyText = useCallback(async () => {
    try {
      const text = buildShareText(briefing, meta);
      await navigator.clipboard.writeText(text);
      showToast("브리핑 텍스트가 복사되었습니다", true);
    } catch {
      showToast("복사에 실패했습니다", false);
    }
  }, [briefing, meta, showToast]);

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(briefingUrl);
      showToast("링크가 복사되었습니다", true);
    } catch {
      showToast("복사에 실패했습니다", false);
    }
  }, [briefingUrl, showToast]);

  const handleShare = useCallback(async () => {
    if (!navigator.share) {
      await handleCopyLink();
      return;
    }
    try {
      await navigator.share({
        title: `[의정브리프] ${meta.title}`,
        text: buildShareText(briefing, meta),
        url: briefingUrl,
      });
    } catch (err) {
      // 사용자가 취소한 경우 무시
      if (err instanceof Error && err.name === "AbortError") return;
      showToast("공유에 실패했습니다", false);
    }
  }, [briefing, meta, briefingUrl, handleCopyLink, showToast]);

  return (
    <div className="no-print relative">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleCopyText}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-brand-800"
          aria-label="전체 브리핑 텍스트 복사"
        >
          <Copy className="size-3.5" aria-hidden />
          전체 복사
        </button>
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-medium text-ink-700 hover:bg-slate-200"
          aria-label="링크 복사"
        >
          <Link2 className="size-3.5" aria-hidden />
          링크
        </button>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-medium text-ink-700 hover:bg-slate-200"
          aria-label="공유"
        >
          <Share2 className="size-3.5" aria-hidden />
          공유
        </button>
      </div>

      {/* 토스트 */}
      {toast.show && (
        <div
          className={`absolute -top-10 left-1/2 -translate-x-1/2 rounded-lg px-3 py-1.5 text-xs font-medium shadow-lg ${
            toast.success ? "bg-green-700 text-white" : "bg-red-600 text-white"
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="inline-flex items-center gap-1">
            {toast.success && <Check className="size-3" aria-hidden />}
            {toast.message}
          </span>
        </div>
      )}
    </div>
  );
}
