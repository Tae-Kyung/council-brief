import "server-only";

import type { TextChunk } from "@/lib/chunking";
import { completeText } from "@/lib/claude";
import { SUMMARIZE_SYSTEM, buildSummarizePrompt } from "@/lib/prompts";

/**
 * 문서 압축 (1단계).
 *
 * 많은 양의 텍스트 청크를 20~30개씩 묶어서
 * "예산 수치·쟁점 후보·조례 관련 문장"만 페이지 번호와 함께 추출한다.
 * 입력 토큰 상한(≈80k)을 넘지 않도록 앞단에서 자른다.
 */

/** 대략적인 토큰 추정: 한국어는 1자 ≈ 1~2 토큰, 보수적으로 1.5로 계산 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length * 1.5);
}

const MAX_INPUT_TOKENS = 80_000;
const BATCH_SIZE = 25;

/**
 * 청크를 배치로 묶어 요약한다.
 * 각 배치에 페이지 마커를 포함하여 원문 추적이 가능하게 한다.
 */
function buildBatchText(chunks: TextChunk[]): string {
  return chunks
    .map((c) => `[[p.${c.pageNumber}]]\n${c.content}`)
    .join("\n\n---\n\n");
}

/**
 * 토큰 상한 내에서 청크를 잘라낸다.
 */
function trimChunksToLimit(chunks: TextChunk[]): TextChunk[] {
  let totalTokens = 0;
  const result: TextChunk[] = [];

  for (const chunk of chunks) {
    const tokens = estimateTokens(chunk.content);
    if (totalTokens + tokens > MAX_INPUT_TOKENS) break;
    result.push(chunk);
    totalTokens += tokens;
  }

  return result;
}

export type SummarizeResult = {
  evidence: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  batchCount: number;
};

/**
 * 전체 문서 청크를 압축 요약한다.
 *
 * 청크가 적으면 단일 패스, 많으면 배치별 요약 후 결합한다.
 */
export async function summarizeDocument(
  chunks: TextChunk[],
  committeeName: string,
  meetingDate: string,
): Promise<SummarizeResult> {
  const trimmed = trimChunksToLimit(chunks);
  const startedAt = Date.now();
  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  // 배치가 적으면 한 번에 처리
  if (trimmed.length <= BATCH_SIZE) {
    const docText = buildBatchText(trimmed);
    const result = await completeText({
      system: SUMMARIZE_SYSTEM,
      prompt: buildSummarizePrompt(committeeName, meetingDate, docText),
      maxTokens: 4_000,
    });

    return {
      evidence: result.text,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      durationMs: Date.now() - startedAt,
      batchCount: 1,
    };
  }

  // 배치별 요약
  const batchSummaries: string[] = [];
  for (let i = 0; i < trimmed.length; i += BATCH_SIZE) {
    const batch = trimmed.slice(i, i + BATCH_SIZE);
    const docText = buildBatchText(batch);
    const result = await completeText({
      system: SUMMARIZE_SYSTEM,
      prompt: buildSummarizePrompt(committeeName, meetingDate, docText),
      maxTokens: 3_000,
    });
    batchSummaries.push(result.text);
    totalInputTokens += result.inputTokens;
    totalOutputTokens += result.outputTokens;
  }

  // 배치 요약 결합
  const combined = batchSummaries.join("\n\n---\n\n");

  // 결합된 요약이 너무 길면 최종 압축
  if (estimateTokens(combined) > 15_000) {
    const finalResult = await completeText({
      system: SUMMARIZE_SYSTEM,
      prompt: buildSummarizePrompt(committeeName, meetingDate, combined),
      maxTokens: 4_000,
    });
    totalInputTokens += finalResult.inputTokens;
    totalOutputTokens += finalResult.outputTokens;

    return {
      evidence: finalResult.text,
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      durationMs: Date.now() - startedAt,
      batchCount: batchSummaries.length + 1,
    };
  }

  return {
    evidence: combined,
    inputTokens: totalInputTokens,
    outputTokens: totalOutputTokens,
    durationMs: Date.now() - startedAt,
    batchCount: batchSummaries.length,
  };
}
