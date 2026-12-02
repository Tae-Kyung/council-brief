"use client";

import { useCallback, useRef, useState } from "react";
import { Upload, FileText, Loader2, AlertCircle, X } from "lucide-react";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

const COMMITTEES = [
  "예산결산특별위원회",
  "행정안전위원회",
  "기획재정위원회",
  "교육위원회",
  "보건복지위원회",
  "환경수자원위원회",
  "도시건설위원회",
  "농림해양수산위원회",
  "문화체육관광위원회",
  "산업경제위원회",
] as const;

type UploadState =
  | { phase: "idle" }
  | { phase: "uploading"; progress: number }
  | { phase: "processing"; stage: string; progress: number; message: string }
  | { phase: "done"; briefingId: string }
  | { phase: "error"; message: string };

export default function UploadForm() {
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const [file, setFile] = useState<File | null>(null);
  const [committeeName, setCommitteeName] = useState("");
  const [customCommittee, setCustomCommittee] = useState("");
  const [meetingDate, setMeetingDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [title, setTitle] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const effectiveCommittee = committeeName === "__custom__" ? customCommittee : committeeName;

  const handleFile = useCallback((f: File | null) => {
    if (!f) return;
    if (f.type !== "application/pdf") {
      setState({ phase: "error", message: "PDF 파일만 업로드할 수 있습니다." });
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      setState({ phase: "error", message: "파일 크기가 20MB를 초과합니다." });
      return;
    }
    setFile(f);
    setState({ phase: "idle" });
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer.files[0];
      handleFile(f ?? null);
    },
    [handleFile],
  );

  const pollStatus = useCallback(async (id: string) => {
    const maxAttempts = 60;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      try {
        const res = await fetch(`/api/briefings/${id}`);
        if (!res.ok) continue;
        const data = await res.json();
        if (data.status === "ready") {
          setState({ phase: "done", briefingId: id });
          return;
        }
        if (data.status === "failed") {
          setState({ phase: "error", message: data.error_message ?? "생성 실패" });
          return;
        }
      } catch {
        // 재시도
      }
    }
    setState({ phase: "error", message: "시간 초과. 나중에 다시 확인해주세요." });
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!file || !effectiveCommittee) return;

      setState({ phase: "uploading", progress: 0 });

      const form = new FormData();
      form.set("committee_name", effectiveCommittee);
      form.set("meeting_date", meetingDate);
      if (title.trim()) form.set("title", title.trim());
      form.set("file", file);

      try {
        // 1. 업로드 & 텍스트 추출
        const uploadRes = await fetch("/api/briefings", {
          method: "POST",
          body: form,
        });

        if (!uploadRes.ok) {
          const data = await uploadRes.json().catch(() => null);
          throw new Error(
            data?.error?.message ?? `업로드 실패 (${uploadRes.status})`,
          );
        }

        const { id } = await uploadRes.json();
        setState({ phase: "processing", stage: "extracted", progress: 30, message: "텍스트 추출 완료" });

        // 2. SSE로 브리핑 생성 진행 추적
        const eventSource = new EventSource(`/api/briefings/${id}/stream`);

        eventSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.stage === "ready") {
              eventSource.close();
              setState({ phase: "done", briefingId: data.briefingId ?? id });
            } else if (data.stage === "failed") {
              eventSource.close();
              setState({ phase: "error", message: data.message ?? "생성 실패" });
            } else {
              setState({
                phase: "processing",
                stage: data.stage,
                progress: data.progress ?? 50,
                message: data.message ?? "처리 중...",
              });
            }
          } catch {
            // 무시
          }
        };

        eventSource.onerror = () => {
          eventSource.close();
          // SSE 연결 실패 시 폴링으로 대체
          pollStatus(id);
        };
      } catch (error) {
        setState({
          phase: "error",
          message: error instanceof Error ? error.message : "업로드 중 오류가 발생했습니다.",
        });
      }
    },
    [file, effectiveCommittee, meetingDate, title, pollStatus],
  );

  if (state.phase === "done") {
    return (
      <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200/80">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-green-100">
          <FileText className="size-6 text-green-700" />
        </div>
        <h2 className="mt-3 text-lg font-semibold text-ink-900">브리핑 생성 완료!</h2>
        <p className="mt-1 text-sm text-ink-500">카드 4장이 준비되었습니다.</p>
        <a
          href={`/briefings/${state.briefingId}`}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-800"
        >
          브리핑 보기
        </a>
      </div>
    );
  }

  const isLoading = state.phase === "uploading" || state.phase === "processing";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* 상임위명 */}
      <div>
        <label htmlFor="committee" className="block text-sm font-medium text-ink-900">
          상임위명 <span className="text-red-500">*</span>
        </label>
        <select
          id="committee"
          value={committeeName}
          onChange={(e) => setCommitteeName(e.target.value)}
          disabled={isLoading}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          <option value="">선택하세요</option>
          {COMMITTEES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
          <option value="__custom__">직접 입력</option>
        </select>
        {committeeName === "__custom__" && (
          <input
            type="text"
            value={customCommittee}
            onChange={(e) => setCustomCommittee(e.target.value)}
            placeholder="상임위명을 입력하세요"
            disabled={isLoading}
            className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        )}
      </div>

      {/* 회의일자 */}
      <div>
        <label htmlFor="meeting-date" className="block text-sm font-medium text-ink-900">
          회의일자 <span className="text-red-500">*</span>
        </label>
        <input
          id="meeting-date"
          type="date"
          value={meetingDate}
          onChange={(e) => setMeetingDate(e.target.value)}
          disabled={isLoading}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {/* 제목 */}
      <div>
        <label htmlFor="title" className="block text-sm font-medium text-ink-900">
          제목 <span className="text-ink-500 text-xs font-normal">(선택)</span>
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="비우면 상임위명 + 회의일자로 자동 생성"
          disabled={isLoading}
          className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {/* 파일 업로드 */}
      <div>
        <label className="block text-sm font-medium text-ink-900">
          PDF 파일 <span className="text-red-500">*</span>
        </label>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-1 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-6 transition-colors ${
            dragOver
              ? "border-brand-500 bg-brand-50"
              : file
                ? "border-green-300 bg-green-50"
                : "border-slate-300 bg-slate-50 hover:border-brand-400"
          } ${isLoading ? "pointer-events-none opacity-50" : ""}`}
          role="button"
          tabIndex={0}
          aria-label="PDF 파일 선택"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            className="hidden"
            aria-hidden
          />
          {file ? (
            <div className="flex items-center gap-2">
              <FileText className="size-5 text-green-600" aria-hidden />
              <span className="text-sm font-medium text-ink-900">{file.name}</span>
              <span className="text-xs text-ink-500">
                ({(file.size / 1024 / 1024).toFixed(1)}MB)
              </span>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setFile(null); }}
                className="rounded-full p-1 hover:bg-slate-200"
                aria-label="파일 제거"
              >
                <X className="size-3.5 text-ink-500" />
              </button>
            </div>
          ) : (
            <>
              <Upload className="size-8 text-ink-500" aria-hidden />
              <p className="text-sm text-ink-700">클릭하거나 PDF를 여기로 끌어놓으세요</p>
              <p className="text-xs text-ink-500">최대 20MB · 300쪽 이하</p>
            </>
          )}
        </div>
      </div>

      {/* 에러 */}
      {state.phase === "error" && (
        <div className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{state.message}</span>
        </div>
      )}

      {/* 진행 상태 */}
      {isLoading && (
        <div className="rounded-xl bg-brand-50 p-4">
          <div className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin text-brand-700" aria-hidden />
            <span className="text-sm font-medium text-brand-700">
              {state.phase === "uploading" ? "업로드 중..." : (state as { message: string }).message}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-brand-100">
            <div
              className="h-1.5 rounded-full bg-brand-600 transition-all duration-500"
              style={{ width: `${state.phase === "uploading" ? 15 : (state as { progress: number }).progress}%` }}
            />
          </div>
          <div className="mt-2 flex gap-2 text-xs text-brand-600">
            <span className={state.phase === "uploading" ? "font-semibold" : ""}>업로드</span>
            <span>→</span>
            <span className={(state as { stage?: string }).stage === "extracting" ? "font-semibold" : ""}>텍스트 추출</span>
            <span>→</span>
            <span className={(state as { stage?: string }).stage === "summarizing" || (state as { stage?: string }).stage === "generating" ? "font-semibold" : ""}>브리핑 작성</span>
            <span>→</span>
            <span className={(state as { stage?: string }).stage === "ready" ? "font-semibold" : ""}>완료</span>
          </div>
        </div>
      )}

      {/* 제출 버튼 */}
      <button
        type="submit"
        disabled={!file || !effectiveCommittee || !meetingDate || isLoading}
        className="w-full rounded-xl bg-brand-700 py-3 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? "처리 중..." : "브리핑 생성 시작"}
      </button>
    </form>
  );
}
