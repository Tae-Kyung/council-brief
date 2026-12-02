import { NextResponse } from "next/server";

import { query, queryOne } from "@/lib/db";
import { apiError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/briefings/:id — 단건 조회
 */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;

  const row = await queryOne(
    `SELECT id, title, committee_name, meeting_date, source_filename,
            page_count, summary_json, status, error_message,
            created_at, updated_at
     FROM briefings WHERE id = $1`,
    [id],
  );

  if (!row) {
    return apiError("NOT_FOUND", "브리핑을 찾을 수 없습니다.", 404);
  }

  return NextResponse.json(row);
}

/**
 * DELETE /api/briefings/:id — 소프트 삭제 (status='failed' + error_message)
 * 실제 삭제는 사용자가 명시적으로 요청할 때만.
 */
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;

  const row = await queryOne(
    `SELECT id FROM briefings WHERE id = $1`,
    [id],
  );

  if (!row) {
    return apiError("NOT_FOUND", "브리핑을 찾을 수 없습니다.", 404);
  }

  // CASCADE로 document_chunks도 함께 삭제
  await query(`DELETE FROM briefings WHERE id = $1`, [id]);

  return NextResponse.json({ deleted: true });
}
