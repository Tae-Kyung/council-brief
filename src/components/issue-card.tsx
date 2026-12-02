import { AlertTriangle } from "lucide-react";
import PageBadge from "@/components/page-badge";
import type { KeyIssue } from "@/lib/briefing-schema";

type Props = {
  issues: KeyIssue[];
};

export default function IssueCard({ issues }: Props) {
  return (
    <section className="print-break-avoid rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
      <div className="flex items-center gap-2">
        <AlertTriangle className="size-5 text-brand-600" aria-hidden />
        <h2 className="text-sm font-semibold text-ink-900">핵심 쟁점</h2>
      </div>
      <ol className="mt-3 space-y-4">
        {issues.map((issue, i) => (
          <li key={i}>
            <h3 className="text-sm font-semibold text-ink-900">
              <span className="mr-1.5 inline-flex size-5 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">
                {i + 1}
              </span>
              {issue.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-700">{issue.body}</p>
            <p className="mt-1 text-xs text-ink-500">
              <strong className="font-medium">왜 중요한가:</strong> {issue.why_it_matters}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {issue.page_refs.map((p) => (
                <PageBadge key={p} page={p} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
