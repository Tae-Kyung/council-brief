import { Calendar, FileText, Landmark } from "lucide-react";

type Props = {
  title: string;
  committeeName: string;
  meetingDate: string;
  pageCount: number;
  headline: string;
  confidence: "high" | "medium" | "low";
};

const CONFIDENCE_LABEL: Record<string, { text: string; color: string }> = {
  high: { text: "신뢰도 높음", color: "bg-green-100 text-green-700" },
  medium: { text: "신뢰도 보통", color: "bg-yellow-100 text-yellow-700" },
  low: { text: "신뢰도 낮음", color: "bg-red-100 text-red-700" },
};

export default function BriefingHeader({
  title,
  committeeName,
  meetingDate,
  pageCount,
  headline,
  confidence,
}: Props) {
  const conf = CONFIDENCE_LABEL[confidence] ?? CONFIDENCE_LABEL.medium;

  return (
    <section className="print-break-avoid rounded-2xl bg-ink-900 p-5 text-white">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold leading-snug">{title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Landmark className="size-3.5" aria-hidden />
              {committeeName}
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="size-3.5" aria-hidden />
              {meetingDate}
            </span>
            <span className="inline-flex items-center gap-1">
              <FileText className="size-3.5" aria-hidden />
              {pageCount}쪽
            </span>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-medium ${conf.color}`}>
          {conf.text}
        </span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-brand-200">{headline}</p>
    </section>
  );
}
