"use client";

import { useState, useCallback } from "react";
import { MessageSquareQuote, ChevronDown, Copy, Check } from "lucide-react";
import PageBadge from "@/components/page-badge";
import type { Question } from "@/lib/briefing-schema";
import { buildQuestionText } from "@/lib/share";

type Props = {
  questions: Question[];
};

function QuestionItem({ question, index }: { question: Question; index: number }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(buildQuestionText(question, index));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 복사 실패 시 무시 (toast 추가 가능)
    }
  }, [question, index]);

  return (
    <li className="border-b border-slate-100 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-start gap-2 py-3 text-left"
        aria-expanded={open}
      >
        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">
          {index + 1}
        </span>
        <span className="flex-1 text-sm font-medium text-ink-900">{question.question}</span>
        <ChevronDown
          className={`mt-0.5 size-4 shrink-0 text-ink-500 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open && (
        <div className="pb-3 pl-7">
          <p className="text-xs text-ink-700">
            <strong className="font-medium">의도:</strong> {question.intent}
          </p>
          <p className="mt-1 text-xs text-ink-500">
            <strong className="font-medium">근거:</strong> {question.evidence}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {question.page_refs.map((p) => (
              <PageBadge key={p} page={p} />
            ))}
            <button
              type="button"
              onClick={handleCopy}
              className="ml-auto inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-medium text-ink-500 hover:bg-slate-200"
              aria-label="이 질의 복사"
            >
              {copied ? (
                <>
                  <Check className="size-3 text-green-600" aria-hidden />
                  복사됨
                </>
              ) : (
                <>
                  <Copy className="size-3" aria-hidden />
                  복사
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function QuestionCard({ questions }: Props) {
  return (
    <section className="print-break-avoid rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
      <div className="flex items-center gap-2">
        <MessageSquareQuote className="size-5 text-brand-600" aria-hidden />
        <h2 className="text-sm font-semibold text-ink-900">송곳 질의</h2>
      </div>
      <ol className="mt-2">
        {questions.map((q, i) => (
          <QuestionItem key={i} question={q} index={i} />
        ))}
      </ol>
    </section>
  );
}
