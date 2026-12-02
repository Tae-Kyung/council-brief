import { queryOne } from "@/lib/db";
import { apiError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/**
 * GET /api/briefings/:id/download — 원본 PDF 다운로드
 */
export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;

  const row = await queryOne<{
    source_filename: string;
    pdf_data: Buffer | null;
  }>(
    `SELECT source_filename, pdf_data FROM briefings WHERE id = $1`,
    [id],
  );

  if (!row) {
    return apiError("NOT_FOUND", "브리핑을 찾을 수 없습니다.", 404);
  }

  if (!row.pdf_data) {
    return apiError("NO_PDF", "원본 PDF가 저장되어 있지 않습니다.", 404);
  }

  const filename = encodeURIComponent(row.source_filename || "document.pdf");

  return new Response(new Uint8Array(row.pdf_data), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
      "Content-Length": String(row.pdf_data.length),
    },
  });
}
