import { Table2 } from "lucide-react";
import type { BriefingData } from "@/lib/briefing-schema";
import PageBadge from "@/components/page-badge";

type Props = {
  budgetChanges: BriefingData["budget_changes"];
};

function formatNumber(n: number | null): string {
  if (n === null) return "-";
  return new Intl.NumberFormat("ko-KR").format(n);
}

function formatPct(n: number | null): string {
  if (n === null) return "-";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

function deltaColor(n: number | null): string {
  if (n === null || n === 0) return "text-ink-700";
  return n > 0 ? "text-increase" : "text-decrease";
}

export default function BudgetTable({ budgetChanges }: Props) {
  const { total, items } = budgetChanges;

  return (
    <section className="print-break-avoid rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
      <div className="flex items-center gap-2">
        <Table2 className="size-5 text-brand-600" aria-hidden />
        <h2 className="text-sm font-semibold text-ink-900">예산 증감 요약</h2>
      </div>

      {/* 합계 */}
      {total.prev_year !== null && total.this_year !== null && (
        <div className="mt-3 flex flex-wrap gap-3 rounded-xl bg-slate-50 p-3 text-xs">
          <div>
            <span className="text-ink-500">전년</span>
            <span className="ml-1 font-semibold text-ink-900">{formatNumber(total.prev_year)}</span>
          </div>
          <div>
            <span className="text-ink-500">올해</span>
            <span className="ml-1 font-semibold text-ink-900">{formatNumber(total.this_year)}</span>
          </div>
          <div>
            <span className="text-ink-500">증감</span>
            <span className={`ml-1 font-semibold ${deltaColor(total.delta)}`}>
              {total.delta !== null && total.delta > 0 ? "+" : ""}
              {formatNumber(total.delta)}
            </span>
            {total.delta_pct !== null && (
              <span className={`ml-1 ${deltaColor(total.delta_pct)}`}>
                ({formatPct(total.delta_pct)})
              </span>
            )}
          </div>
        </div>
      )}

      {/* 테이블 (가로 스크롤) */}
      <div className="mt-3 -mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[500px] text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-left text-ink-500">
              <th className="pb-2 pr-3 font-medium">사업명</th>
              <th className="pb-2 pr-3 font-medium text-right">전년</th>
              <th className="pb-2 pr-3 font-medium text-right">올해</th>
              <th className="pb-2 pr-3 font-medium text-right">증감</th>
              <th className="pb-2 pr-3 font-medium text-right">증감률</th>
              <th className="pb-2 font-medium">근거</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i} className="border-b border-slate-100">
                <td className="py-2 pr-3">
                  <span className="font-medium text-ink-900">{item.project}</span>
                  {item.department && (
                    <span className="ml-1 text-ink-500">({item.department})</span>
                  )}
                  {item.note && (
                    <p className="mt-0.5 text-[10px] text-ink-500">{item.note}</p>
                  )}
                </td>
                <td className="py-2 pr-3 text-right text-ink-700 tabular-nums">
                  {formatNumber(item.prev_year)}
                </td>
                <td className="py-2 pr-3 text-right text-ink-700 tabular-nums">
                  {formatNumber(item.this_year)}
                </td>
                <td className={`py-2 pr-3 text-right font-medium tabular-nums ${deltaColor(item.delta)}`}>
                  {item.delta !== null && item.delta > 0 ? "+" : ""}
                  {formatNumber(item.delta)}
                </td>
                <td className={`py-2 pr-3 text-right tabular-nums ${deltaColor(item.delta_pct)}`}>
                  {formatPct(item.delta_pct)}
                </td>
                <td className="py-2">
                  <div className="flex flex-wrap gap-0.5">
                    {item.page_refs.map((p) => (
                      <PageBadge key={p} page={p} />
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
