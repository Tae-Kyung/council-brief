import "server-only";

import type { PageText } from "@/lib/pdf";

/**
 * 페이지 보존 텍스트 청킹.
 *
 * 페이지 단위 텍스트를 2,500~3,000자 청크로 분할하되,
 * 모든 청크에 원본 `page_number`를 유지한다.
 */

const DEFAULT_CHUNK_SIZE = 2_800;
const DEFAULT_OVERLAP = 200;

export type TextChunk = {
  pageNumber: number;
  content: string;
  chunkIndex: number;
};

/**
 * 페이지별 텍스트를 고정 크기 청크로 분할한다.
 * 한 페이지가 chunkSize보다 길면 여러 청크로 나누되 overlap을 둔다.
 * 빈 페이지는 건너뛴다.
 */
export function chunkPages(
  pages: PageText[],
  chunkSize: number = DEFAULT_CHUNK_SIZE,
  overlap: number = DEFAULT_OVERLAP,
): TextChunk[] {
  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const text = page.text.trim();
    if (!text) continue;

    if (text.length <= chunkSize) {
      chunks.push({
        pageNumber: page.pageNumber,
        content: text,
        chunkIndex: chunkIndex++,
      });
    } else {
      // 큰 페이지를 여러 청크로 분할
      let start = 0;
      while (start < text.length) {
        const end = Math.min(start + chunkSize, text.length);
        const content = text.slice(start, end).trim();
        if (content) {
          chunks.push({
            pageNumber: page.pageNumber,
            content,
            chunkIndex: chunkIndex++,
          });
        }
        start += chunkSize - overlap;
      }
    }
  }

  return chunks;
}
