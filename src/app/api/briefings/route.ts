import { NextResponse } from "next/server";

import { query } from "@/lib/db";
import { apiError } from "@/lib/errors";
import { extractPdfPages, isPdfBuffer, PdfValidationError } from "@/lib/pdf";
import { chunkPages } from "@/lib/chunking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/briefings — 브리핑 목록 조회
 */
export async function GET() {
  const rows = await query(
    `SELECT id, title, committee_name, meeting_date, status, page_count, created_at, updated_at
     FROM briefings
     ORDER BY created_at DESC
     LIMIT 50`,
  );
  return NextResponse.json({ briefings: rows });
}

/**
 * POST /api/briefings — PDF 업로드 + 텍스트 추출 + 청킹을 한 번에 수행
 *
 * multipart/form-data:
 *   - committee_name (string, 필수)
 *   - meeting_date (string YYYY-MM-DD, 필수)
 *   - title (string, 선택)
 *   - file (PDF, 필수)
 */
export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError("INVALID_FORM", "요청 형식이 올바르지 않습니다.", 400);
  }

  // 필수값 추출
  const committeeName = formData.get("committee_name");
  const meetingDate = formData.get("meeting_date");
  const file = formData.get("file");
  const titleInput = formData.get("title");

  if (!committeeName || typeof committeeName !== "string" || !committeeName.trim()) {
    return apiError("MISSING_COMMITTEE", "상임위명을 입력해주세요.", 400);
  }

  if (!meetingDate || typeof meetingDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(meetingDate)) {
    return apiError("MISSING_DATE", "회의일자를 YYYY-MM-DD 형식으로 입력해주세요.", 400);
  }

  if (!file || !(file instanceof File)) {
    return apiError("MISSING_FILE", "PDF 파일을 첨부해주세요.", 400);
  }

  // MIME 검증
  if (file.type !== "application/pdf") {
    return apiError("INVALID_MIME", "PDF 파일만 업로드할 수 있습니다.", 400);
  }

  // 크기 검증 (서버에서 재검증)
  const maxBytes = Number(process.env.MAX_UPLOAD_MB ?? 20) * 1024 * 1024;
  if (file.size > maxBytes) {
    return apiError("FILE_TOO_LARGE", `파일 크기가 ${process.env.MAX_UPLOAD_MB ?? 20}MB를 초과합니다.`, 413);
  }

  const buffer = new Uint8Array(await file.arrayBuffer());

  // 매직 바이트 검증
  if (!isPdfBuffer(buffer)) {
    return apiError("NOT_PDF", "PDF 파일이 아닙니다.", 400);
  }

  const title =
    (typeof titleInput === "string" && titleInput.trim()) ||
    `${committeeName.trim()} ${meetingDate}`;

  // 파일명에서 경로 제거 (경로 traversal 방지)
  const sourceFilename = (file.name || "unknown.pdf").replace(/^.*[\\/]/, "");

  // briefing 행 생성 (uploaded) + PDF 바이너리 저장
  const [row] = await query<{ id: string }>(
    `INSERT INTO briefings (title, committee_name, meeting_date, source_filename, pdf_data, status)
     VALUES ($1, $2, $3, $4, $5, 'uploaded')
     RETURNING id`,
    [title, committeeName.trim(), meetingDate, sourceFilename, Buffer.from(buffer)],
  );

  const briefingId = row.id;

  // 비동기 텍스트 추출 & 청킹 (같은 요청 내 처리 — 60초 타임아웃 활용)
  try {
    // 상태: extracting
    await query(
      `UPDATE briefings SET status = 'extracting' WHERE id = $1`,
      [briefingId],
    );

    const pages = await extractPdfPages(buffer);

    // 페이지 수 저장
    await query(
      `UPDATE briefings SET page_count = $1 WHERE id = $2`,
      [pages.length, briefingId],
    );

    // 청킹
    const chunks = chunkPages(pages);

    // 기존 청크 삭제 후 삽입 (멱등성)
    await query(
      `DELETE FROM document_chunks WHERE briefing_id = $1`,
      [briefingId],
    );

    // 500행 단위 배치 삽입
    const BATCH_SIZE = 500;
    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);
      const values: unknown[] = [];
      const placeholders: string[] = [];

      batch.forEach((chunk, idx) => {
        const offset = idx * 3;
        placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3})`);
        values.push(briefingId, chunk.pageNumber, chunk.content);
      });

      await query(
        `INSERT INTO document_chunks (briefing_id, page_number, content)
         VALUES ${placeholders.join(", ")}`,
        values,
      );
    }

    // 상태: extracted
    await query(
      `UPDATE briefings SET status = 'extracted' WHERE id = $1`,
      [briefingId],
    );

    return NextResponse.json(
      { id: briefingId, status: "extracted", pageCount: pages.length, chunks: chunks.length },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof PdfValidationError
        ? error.message
        : "PDF 처리 중 오류가 발생했습니다. 다시 시도해주세요.";

    const code =
      error instanceof PdfValidationError ? error.code : "EXTRACTION_FAILED";

    await query(
      `UPDATE briefings SET status = 'failed', error_message = $1 WHERE id = $2`,
      [message, briefingId],
    );

    console.error("[briefings/POST] extraction failed:", error);
    return apiError(code, message, 400);
  }
}
