import { ShieldCheck } from "lucide-react";
import PageBadge from "@/components/page-badge";
import type { Checkpoint } from "@/lib/briefing-schema";

type Props = {
  checkpoints: Checkpoint[];
};

export default function CheckpointCard({ checkpoints }: Props) {
  return (
    <section className="print-break-avoid rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-brand-600" aria-hidden />
        <h2 className="text-sm font-semibold text-ink-900">타 지자체 체크포인트</h2>
      </div>
      <ol className="mt-3 space-y-4">
        {checkpoints.map((cp, i) => (
          <li key={i}>
            <h3 className="text-sm font-semibold text-ink-900">
              <span className="mr-1.5 inline-flex size-5 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">
                {i + 1}
              </span>
              {cp.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-700">
              <strong className="font-medium">비교:</strong> {cp.comparison}
            </p>
            <p className="mt-0.5 text-xs text-red-600">
              <strong className="font-medium">위험:</strong> {cp.risk}
            </p>
            <p className="mt-0.5 text-xs text-ink-500">
              <strong className="font-medium">확인 사항:</strong> {cp.action}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {cp.page_refs.map((p) => (
                <PageBadge key={p} page={p} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
