export const dynamic = "force-dynamic";

import Link from "next/link";
import {
  ArrowRight,
  FileText,
  Landmark,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

import { query } from "@/lib/db";

type BriefingListItem = {
  id: string;
  title: string;
  committee_name: string;
  meeting_date: string;
  status: string;
  page_count: number;
  created_at: string;
};

const STATUS_CONFIG: Record<string, { icon: typeof CheckCircle2; text: string; color: string }> = {
  ready: { icon: CheckCircle2, text: "완료", color: "text-green-600" },
  generating: { icon: Loader2, text: "생성 중", color: "text-blue-500" },
  extracted: { icon: Clock, text: "대기", color: "text-yellow-600" },
  extracting: { icon: Loader2, text: "추출 중", color: "text-blue-500" },
  uploaded: { icon: Clock, text: "업로드됨", color: "text-slate-400" },
  failed: { icon: AlertCircle, text: "실패", color: "text-red-500" },
};

async function getRecentBriefings(): Promise<BriefingListItem[]> {
  try {
    return await query<BriefingListItem>(
      `SELECT id, title, committee_name, meeting_date, status, page_count, created_at
       FROM briefings ORDER BY created_at DESC LIMIT 20`,
    );
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const briefings = await getRecentBriefings();

  return (
    <div className="min-h-dvh bg-white">
      {/* 네비게이션 — Google 스타일 미니멀 */}
      <nav className="sticky top-0 z-10 border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-brand-700 text-white">
              <Landmark className="size-4" aria-hidden />
            </span>
            <span className="text-[15px] font-semibold text-ink-900">의정브리프</span>
          </Link>
          <Link
            href="/new"
            className="inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-brand-800 active:scale-[0.98]"
          >
            <Plus className="size-3.5" aria-hidden />
            새 브리핑
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
        {/* 히어로 — 심플 센터 정렬 */}
        {briefings.length === 0 && (
          <section className="pb-6 pt-16 text-center sm:pt-24">
            <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-50">
              <FileText className="size-7 text-brand-600" aria-hidden />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
              상임위·예산서를 10분 브리핑으로
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-500">
              수백 쪽 예산서 PDF를 올리면 핵심 쟁점, 예산 증감표, 체크포인트,
              송곳 질의 5개가 근거 페이지와 함께 정리됩니다.
            </p>
            <Link
              href="/new"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-800 active:scale-[0.98]"
            >
              예산서 올리기
              <ArrowRight className="size-4" aria-hidden />
            </Link>

            {/* 기능 카드 — Facebook 카드 그리드 */}
            <div className="mx-auto mt-12 grid max-w-lg gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-2">
              {[
                { title: "핵심 쟁점 3", desc: "회의에서 다툼이 될 포인트" },
                { title: "예산 증감표", desc: "세부사업별 전년 대비 비교" },
                { title: "체크포인트 3", desc: "타 지자체·조례 비교 검토" },
                { title: "송곳 질의 5", desc: "근거 페이지 포함, 복사 가능" },
              ].map((item) => (
                <div key={item.title} className="bg-white px-5 py-4 text-left">
                  <p className="text-[13px] font-semibold text-ink-900">{item.title}</p>
                  <p className="mt-0.5 text-xs text-ink-500">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 브리핑 목록 — Google Tasks / Keep 스타일 */}
        {briefings.length > 0 && (
          <section className="pt-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold uppercase tracking-wide text-ink-500">
                최근 브리핑
              </h2>
              <span className="text-xs text-ink-500">{briefings.length}건</span>
            </div>

            <ul className="mt-3 divide-y divide-slate-100">
              {briefings.map((b) => {
                const cfg = STATUS_CONFIG[b.status] ?? STATUS_CONFIG.uploaded;
                const StatusIcon = cfg.icon;
                const dateStr = String(b.meeting_date).split("T")[0];

                return (
                  <li key={b.id}>
                    <Link
                      href={`/briefings/${b.id}`}
                      className="group flex items-center gap-3 py-3.5 transition-colors hover:bg-slate-50 -mx-4 px-4 rounded-xl"
                    >
                      {/* 상태 아이콘 */}
                      <span className={`flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-50 ${cfg.color}`}>
                        <StatusIcon className={`size-4 ${b.status === "generating" || b.status === "extracting" ? "animate-spin" : ""}`} aria-hidden />
                      </span>

                      {/* 내용 */}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-medium text-ink-900 group-hover:text-brand-700">
                          {b.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-2 text-xs text-ink-500">
                          <span>{b.committee_name}</span>
                          <span className="text-slate-300">·</span>
                          <span>{dateStr}</span>
                          {b.page_count > 0 && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span>{b.page_count}쪽</span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* 상태 태그 */}
                      <span className={`shrink-0 text-xs font-medium ${cfg.color}`}>
                        {cfg.text}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>

      {/* 푸터 */}
      <footer className="fixed bottom-0 left-0 right-0 border-t border-slate-100 bg-white/80 py-3 backdrop-blur no-print">
        <p className="text-center text-[11px] text-ink-500">
          AI 생성 검토 보조 자료 · 최종 판단은 원문 대조 후 이용하세요
        </p>
      </footer>
    </div>
  );
}
