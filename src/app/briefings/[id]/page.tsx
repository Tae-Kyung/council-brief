import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, AlertCircle, FileText } from "lucide-react";

import { queryOne } from "@/lib/db";
import { BriefingSchema } from "@/lib/briefing-schema";
import type { BriefingData } from "@/lib/briefing-schema";
import BriefingHeader from "@/components/briefing-header";
import IssueCard from "@/components/issue-card";
import BudgetTable from "@/components/budget-table";
import CheckpointCard from "@/components/checkpoint-card";
import QuestionCard from "@/components/question-card";
import ShareBar from "@/components/share-bar";
import BriefingActions from "@/components/briefing-actions";

type PageProps = {
  params: Promise<{ id: string }>;
};

type BriefingRow = {
  id: string;
  title: string;
  committee_name: string;
  meeting_date: string;
  page_count: number;
  summary_json: unknown;
  status: string;
  error_message: string | null;
  has_pdf: boolean;
};

async function getBriefing(id: string): Promise<BriefingRow | null> {
  return queryOne<BriefingRow>(
    `SELECT id, title, committee_name, meeting_date, page_count,
            summary_json, status, error_message,
            (pdf_data IS NOT NULL) AS has_pdf
     FROM briefings WHERE id = $1`,
    [id],
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const row = await getBriefing(id);

  if (!row) return { title: "브리핑을 찾을 수 없습니다" };

  return {
    title: row.title,
    description: `${row.committee_name} ${row.meeting_date} 브리핑`,
    openGraph: {
      title: `[의정브리프] ${row.title}`,
      description: `${row.committee_name} · ${row.meeting_date}`,
    },
  };
}

export default async function BriefingPage({ params }: PageProps) {
  const { id } = await params;
  const row = await getBriefing(id);

  if (!row) notFound();

  const meetingDateStr = String(row.meeting_date).split("T")[0];

  // 아직 ready가 아닌 경우
  if (row.status !== "ready" || !row.summary_json) {
    return (
      <div className="min-h-dvh bg-slate-50">
        <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/85 backdrop-blur">
          <div className="mx-auto flex max-w-md items-center gap-3 px-5 py-3">
            <Link href="/" className="flex size-8 items-center justify-center rounded-lg hover:bg-slate-100" aria-label="홈으로">
              <ArrowLeft className="size-4 text-ink-700" />
            </Link>
            <h1 className="text-base font-semibold text-ink-900">{row.title}</h1>
          </div>
        </header>
        <main className="mx-auto w-full max-w-md px-5 py-10 text-center">
          {row.status === "failed" ? (
            <div className="rounded-2xl bg-red-50 p-6">
              <AlertCircle className="mx-auto size-8 text-red-500" />
              <p className="mt-3 text-sm font-medium text-red-700">생성에 실패했습니다</p>
              <p className="mt-1 text-xs text-red-600">{row.error_message}</p>
              <Link href="/new" className="mt-4 inline-block rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white">
                다시 시도
              </Link>
            </div>
          ) : (
            <div className="rounded-2xl bg-brand-50 p-6">
              <div className="mx-auto size-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700" />
              <p className="mt-3 text-sm font-medium text-brand-700">
                {row.status === "uploaded" && "업로드 완료. 텍스트 추출 대기 중..."}
                {row.status === "extracting" && "텍스트 추출 중..."}
                {row.status === "extracted" && "브리핑 생성 대기 중..."}
                {row.status === "generating" && "브리핑 작성 중..."}
              </p>
              <p className="mt-1 text-xs text-brand-600">페이지를 새로고침하면 최신 상태를 확인할 수 있습니다.</p>
            </div>
          )}
        </main>
      </div>
    );
  }

  // JSON 파싱 & 검증
  let briefing: BriefingData;
  try {
    const raw = typeof row.summary_json === "string" ? JSON.parse(row.summary_json) : row.summary_json;
    briefing = BriefingSchema.parse(raw);
  } catch {
    return (
      <div className="min-h-dvh bg-slate-50">
        <main className="mx-auto w-full max-w-md px-5 py-10 text-center">
          <p className="text-sm text-red-600">브리핑 데이터를 읽을 수 없습니다.</p>
          <Link href="/new" className="mt-4 inline-block rounded-xl bg-brand-700 px-4 py-2 text-sm font-semibold text-white">
            새 브리핑 만들기
          </Link>
        </main>
      </div>
    );
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const briefingUrl = `${appUrl}/briefings/${id}`;

  return (
    <div className="min-h-dvh bg-slate-50">
      {/* 상단 바 */}
      <header className="no-print sticky top-0 z-10 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-md items-center gap-3 px-5 py-3">
          <Link href="/" className="flex size-8 items-center justify-center rounded-lg hover:bg-slate-100" aria-label="홈으로">
            <ArrowLeft className="size-4 text-ink-700" />
          </Link>
          <h1 className="truncate text-base font-semibold text-ink-900">{row.title}</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md space-y-4 px-5 pb-16 pt-4 lg:max-w-2xl">
        {/* 헤더·요약 */}
        <BriefingHeader
          title={row.title}
          committeeName={row.committee_name}
          meetingDate={meetingDateStr}
          pageCount={row.page_count}
          headline={briefing.headline}
          confidence={briefing.confidence}
        />

        {/* 공유 바 */}
        <ShareBar
          briefing={briefing}
          meta={{
            title: row.title,
            committeeName: row.committee_name,
            meetingDate: meetingDateStr,
          }}
          briefingUrl={briefingUrl}
        />

        {/* 카드 4장 */}
        <IssueCard issues={briefing.key_issues} />
        <BudgetTable budgetChanges={briefing.budget_changes} />
        <CheckpointCard checkpoints={briefing.checkpoints} />
        <QuestionCard questions={briefing.questions} />

        {/* 경고사항 */}
        {briefing.warnings.length > 0 && (
          <section className="rounded-2xl bg-yellow-50 p-4 ring-1 ring-yellow-200">
            <h2 className="text-xs font-semibold text-yellow-800">주의사항</h2>
            <ul className="mt-1 space-y-0.5">
              {briefing.warnings.map((w, i) => (
                <li key={i} className="text-xs text-yellow-700">• {w}</li>
              ))}
            </ul>
          </section>
        )}

        {/* 원본 다운로드 + 관리 */}
        <div className="no-print space-y-3">
          {row.has_pdf && (
            <a
              href={`/api/briefings/${id}/download`}
              download
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium text-ink-700 hover:bg-slate-50"
            >
              <FileText className="size-3.5" aria-hidden />
              원본 PDF 다운로드 ({row.page_count}쪽)
            </a>
          )}
          <BriefingActions briefingId={id} status={row.status} />
        </div>

        {/* 면책 */}
        <footer className="rounded-2xl bg-slate-100 p-4 text-center text-[11px] text-ink-500">
          이 브리핑은 AI가 생성한 검토 보조 자료입니다.<br />
          최종 판단과 발언은 원문 자료 대조 후 이용하세요.
        </footer>
      </main>
    </div>
  );
}
