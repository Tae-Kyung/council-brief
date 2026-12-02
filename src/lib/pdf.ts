import "server-only";

import { getDocumentProxy, extractText } from "unpdf";

/**
 * PDF 텍스트 추출 유틸.
 *
 * - `unpdf`를 사용하여 서버리스 환경에서 worker 없이 동작한다.
 * - 모든 함수는 서버에서만 실행된다(`server-only`).
 */

const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB ?? 20);
const MAX_PDF_PAGES = Number(process.env.MAX_PDF_PAGES ?? 300);

export const PDF_LIMITS = {
  maxBytes: MAX_UPLOAD_MB * 1024 * 1024,
  maxPages: MAX_PDF_PAGES,
  minTextLength: 1_000,
} as const;

export class PdfValidationError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = "PdfValidationError";
  }
}

/** 매직 바이트(%PDF-)를 확인한다. */
export function isPdfBuffer(buffer: Uint8Array): boolean {
  if (buffer.length < 5) return false;
  // %PDF-
  return (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  );
}

export type PageText = {
  pageNumber: number;
  text: string;
};

/**
 * PDF 버퍼에서 페이지별 텍스트를 추출한다.
 *
 * @returns 페이지별 텍스트 배열 (1-indexed page_number)
 * @throws PdfValidationError 크기·페이지·텍스트 검증 실패 시
 */
export async function extractPdfPages(buffer: Uint8Array): Promise<PageText[]> {
  // 크기 검증
  if (buffer.byteLength > PDF_LIMITS.maxBytes) {
    throw new PdfValidationError(
      `파일 크기가 ${MAX_UPLOAD_MB}MB를 초과합니다.`,
      "FILE_TOO_LARGE",
    );
  }

  // 매직 바이트 검증
  if (!isPdfBuffer(buffer)) {
    throw new PdfValidationError(
      "PDF 파일이 아닙니다. PDF 형식의 파일만 업로드할 수 있습니다.",
      "NOT_PDF",
    );
  }

  const doc = await getDocumentProxy(new Uint8Array(buffer));

  // 페이지 수 검증
  if (doc.numPages > PDF_LIMITS.maxPages) {
    throw new PdfValidationError(
      `페이지 수(${doc.numPages})가 ${MAX_PDF_PAGES}쪽 상한을 초과합니다.`,
      "TOO_MANY_PAGES",
    );
  }

  // 페이지별 텍스트 추출
  const { text: allText, totalPages } = await extractText(doc, {
    mergePages: false,
  });

  const pages: PageText[] = [];
  const textArray = allText as string[];

  for (let i = 0; i < totalPages; i++) {
    const text = (textArray[i] ?? "").trim();
    pages.push({ pageNumber: i + 1, text });
  }

  // 전체 텍스트 길이 검증 (스캔본 감지)
  const totalLength = pages.reduce((sum, p) => sum + p.text.length, 0);
  if (totalLength < PDF_LIMITS.minTextLength) {
    throw new PdfValidationError(
      "이미지 PDF(스캔본)는 지원하지 않습니다. 텍스트가 포함된 PDF를 올려주세요. (OCR 지원은 v2에서 제공 예정)",
      "EMPTY_DOCUMENT",
    );
  }

  return pages;
}
