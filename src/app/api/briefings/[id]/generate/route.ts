import { NextResponse } from "next/server";

import type { TextChunk } from "@/lib/chunking";
import { generateBriefing } from "@/lib/briefing";
import { query, queryOne } from "@/lib/db";
import { apiError, BriefingGenerationError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Params = { params: Promise<{ id: string }> };

/**
 * POST /api/briefings/:id/generate — AI 브리핑 생성
 *
 * extracted 상태인 브리핑에 대해서만 실행한다.
 * 이미 ready인 경우에도 다시 생성(덮어쓰기)을 허용한다.
 */
export async function POST(_request: Request, { params }: Params) {
  const { id } = await params;

  // 브리핑 조회
  const briefing = await queryOne<{
    id: string;
    status: string;
    committee_name: string;
    meeting_date: string;
    page_count: number;
  }>(
    `SELECT id, status, committee_name, meeting_date, page_count
     FROM briefings WHERE id = $1`,
    [id],
  );

  if (!briefing) {
    return apiError("NOT_FOUND", "브리핑을 찾을 수 없습니다.", 404);
  }

  if (briefing.status !== "extracted" && briefing.status !== "ready") {
    return apiError(
      "INVALID_STATUS",
      `현재 상태(${briefing.status})에서는 브리핑을 생성할 수 없습니다. 텍스트 추출이 완료된 후 시도해주세요.`,
      400,
    );
  }

  // 상태: generating
  await query(
    `UPDATE briefings SET status = 'generating', error_message = NULL WHERE id = $1`,
    [id],
  );

  try {
    // 청크 조회
    const chunkRows = await query<{ page_number: number; content: string }>(
      `SELECT page_number, content FROM document_chunks
       WHERE briefing_id = $1 ORDER BY page_number, created_at`,
      [id],
    );

    if (chunkRows.length === 0) {
      throw new BriefingGenerationError("추출된 텍스트가 없습니다. 다시 업로드해주세요.");
    }

    const chunks: TextChunk[] = chunkRows.map((r, i) => ({
      pageNumber: r.page_number,
      content: r.content,
      chunkIndex: i,
    }));

    const meetingDateStr = String(briefing.meeting_date).split("T")[0];

    const result = await generateBriefing(
      chunks,
      briefing.committee_name,
      meetingDateStr,
      briefing.page_count,
    );

    // DB 저장
    await query(
      `UPDATE briefings
       SET summary_json = $1, status = 'ready', error_message = NULL, updated_at = now()
       WHERE id = $2`,
      [JSON.stringify(result.data), id],
    );

    return NextResponse.json({
      id,
      status: "ready",
      stats: result.stats,
    });
  } catch (error) {
    const message =
      error instanceof BriefingGenerationError
        ? error.message
        : "브리핑 생성 중 오류가 발생했습니다. 다시 시도해주세요.";

    await query(
      `UPDATE briefings SET status = 'failed', error_message = $1 WHERE id = $2`,
      [message, id],
    );

    console.error("[generate] failed:", error);
    return apiError("GENERATION_FAILED", message, 500);
  }
}
