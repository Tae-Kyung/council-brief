import "server-only";

import type { TextChunk } from "@/lib/chunking";
import { BriefingSchema, validatePageRefs } from "@/lib/briefing-schema";
import type { BriefingData } from "@/lib/briefing-schema";
import { completeText } from "@/lib/claude";
import { BriefingGenerationError } from "@/lib/errors";
import {
  BRIEFING_SYSTEM,
  buildBriefingPrompt,
  buildRetryPrompt,
} from "@/lib/prompts";
import { summarizeDocument } from "@/lib/summarize";

/**
 * 브리핑 생성 오케스트레이션.
 *
 * 1단계: 문서 청크를 요약(압축)
 * 2단계: 요약 근거로 4개 섹션 JSON 생성
 * 3단계: zod 검증 (실패 시 1회 재시도)
 * 4단계: 페이지 번호 범위 검증
 */

export type GenerateBriefingResult = {
  data: BriefingData;
  stats: {
    summarizeDurationMs: number;
    generateDurationMs: number;
    totalDurationMs: number;
    totalInputTokens: number;
    totalOutputTokens: number;
    retried: boolean;
  };
};

/** JSON 문자열에서 코드 블록 래퍼를 제거한다 */
function extractJson(text: string): string {
  let cleaned = text.trim();
  // ```json ... ``` 형태 제거
  if (cleaned.startsWith("```")) {
    const firstNewline = cleaned.indexOf("\n");
    cleaned = cleaned.slice(firstNewline + 1);
    if (cleaned.endsWith("```")) {
      cleaned = cleaned.slice(0, -3);
    }
  }
  return cleaned.trim();
}

export async function generateBriefing(
  chunks: TextChunk[],
  committeeName: string,
  meetingDate: string,
  totalPages: number,
): Promise<GenerateBriefingResult> {
  const totalStart = Date.now();

  // 1단계: 문서 압축
  console.log("[briefing] step 1: summarizing document...");
  const summary = await summarizeDocument(chunks, committeeName, meetingDate);
  console.log(
    `[briefing] step 1 done: ${summary.batchCount} batches, ` +
    `tokens in=${summary.inputTokens} out=${summary.outputTokens}, ` +
    `${summary.durationMs}ms`,
  );

  let totalInputTokens = summary.inputTokens;
  let totalOutputTokens = summary.outputTokens;

  // 2단계: 최종 JSON 생성
  console.log("[briefing] step 2: generating briefing JSON...");
  const genStart = Date.now();
  const genResult = await completeText({
    system: BRIEFING_SYSTEM,
    prompt: buildBriefingPrompt(committeeName, meetingDate, summary.evidence),
  });
  totalInputTokens += genResult.inputTokens;
  totalOutputTokens += genResult.outputTokens;
  console.log(
    `[briefing] step 2 done: tokens in=${genResult.inputTokens} out=${genResult.outputTokens}, ${genResult.durationMs}ms`,
  );

  // 3단계: zod 검증
  let parsed: BriefingData;
  let retried = false;

  try {
    const json = JSON.parse(extractJson(genResult.text));
    parsed = BriefingSchema.parse(json);
  } catch (firstError) {
    // 1회 재시도
    console.log("[briefing] step 3: validation failed, retrying...");
    retried = true;

    const errorMsg = firstError instanceof Error ? firstError.message : String(firstError);
    const retryResult = await completeText({
      system: BRIEFING_SYSTEM,
      prompt: buildRetryPrompt(
        committeeName,
        meetingDate,
        summary.evidence,
        errorMsg,
      ),
    });
    totalInputTokens += retryResult.inputTokens;
    totalOutputTokens += retryResult.outputTokens;

    try {
      const retryJson = JSON.parse(extractJson(retryResult.text));
      parsed = BriefingSchema.parse(retryJson);
    } catch (secondError) {
      const msg = secondError instanceof Error ? secondError.message : String(secondError);
      throw new BriefingGenerationError(
        `브리핑 JSON 검증에 실패했습니다 (재시도 후에도 실패). 다시 시도해주세요. 오류: ${msg}`,
      );
    }
  }

  // 4단계: 페이지 번호 범위 검증
  const validated = validatePageRefs(parsed, totalPages);

  const generateDurationMs = Date.now() - genStart;
  const totalDurationMs = Date.now() - totalStart;

  console.log(
    `[briefing] completed: total ${totalDurationMs}ms, ` +
    `tokens in=${totalInputTokens} out=${totalOutputTokens}, retried=${retried}`,
  );

  return {
    data: validated,
    stats: {
      summarizeDurationMs: summary.durationMs,
      generateDurationMs,
      totalDurationMs,
      totalInputTokens,
      totalOutputTokens,
      retried,
    },
  };
}
