import type { TextChunk } from "@/lib/chunking";
import { generateBriefing } from "@/lib/briefing";
import { query, queryOne } from "@/lib/db";
import { BriefingGenerationError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/briefings/:id/stream — SSE로 브리핑 생성 진행 상황 전송
 *
 * Vercel Hobby 플랜에서 첫 바이트가 나가야 타임아웃이 연장되므로,
 * 생성 중에도 heartbeat를 주기적으로 전송한다.
 */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;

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
    return new Response(
      JSON.stringify({ error: { code: "NOT_FOUND", message: "브리핑을 찾을 수 없습니다." } }),
      { status: 404, headers: { "Content-Type": "application/json" } },
    );
  }

  // 이미 ready이면 즉시 완료 이벤트
  if (briefing.status === "ready") {
    const encoder = new TextEncoder();
    const body = encoder.encode(
      `data: ${JSON.stringify({ stage: "ready", briefingId: id })}\n\n`,
    );
    return new Response(body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }

  if (briefing.status !== "extracted" && briefing.status !== "uploaded") {
    const encoder = new TextEncoder();
    const body = encoder.encode(
      `data: ${JSON.stringify({ stage: briefing.status, briefingId: id })}\n\n`,
    );
    return new Response(body, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      function send(data: Record<string, unknown>) {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          // stream already closed
        }
      }

      // heartbeat: Vercel에서 연결을 유지하기 위해 주기적으로 전송
      const heartbeat = setInterval(() => {
        send({ stage: "heartbeat", ts: Date.now() });
      }, 5_000);

      try {
        send({ stage: "started", progress: 5, message: "준비 중..." });

        // 청크 조회
        const chunkRows = await query<{ page_number: number; content: string }>(
          `SELECT page_number, content FROM document_chunks
           WHERE briefing_id = $1 ORDER BY page_number, created_at`,
          [id],
        );

        if (chunkRows.length === 0) {
          throw new BriefingGenerationError("추출된 텍스트가 없습니다.");
        }

        const chunks: TextChunk[] = chunkRows.map((r, i) => ({
          pageNumber: r.page_number,
          content: r.content,
          chunkIndex: i,
        }));

        send({ stage: "extracting", progress: 15, message: "텍스트 추출 완료" });

        await query(
          `UPDATE briefings SET status = 'generating', error_message = NULL WHERE id = $1`,
          [id],
        );

        send({ stage: "generating", progress: 30, message: "브리핑 작성 중..." });

        const meetingDateStr = String(briefing.meeting_date).split("T")[0];

        const result = await generateBriefing(
          chunks,
          briefing.committee_name,
          meetingDateStr,
          briefing.page_count,
        );

        send({ stage: "saving", progress: 90, message: "저장 중..." });

        await query(
          `UPDATE briefings
           SET summary_json = $1, status = 'ready', error_message = NULL, updated_at = now()
           WHERE id = $2`,
          [JSON.stringify(result.data), id],
        );

        send({ stage: "ready", progress: 100, briefingId: id });
      } catch (error) {
        const message =
          error instanceof BriefingGenerationError
            ? error.message
            : "브리핑 생성 중 오류가 발생했습니다.";

        await query(
          `UPDATE briefings SET status = 'failed', error_message = $1 WHERE id = $2`,
          [message, id],
        ).catch(() => {});

        send({ stage: "failed", message });
        console.error("[stream] failed:", error);
      } finally {
        clearInterval(heartbeat);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
