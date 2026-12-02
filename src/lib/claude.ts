import "server-only";

import Anthropic from "@anthropic-ai/sdk";

/**
 * Anthropic Claude 클라이언트 유틸.
 *
 * 주의 (SDK v1 / API 버전 2026-10-21):
 *  - `temperature`, `top_p`, `top_k`는 더 이상 전송할 수 없다(400 오류).
 *    "더 일관된 출력"이 필요하면 프롬프트와 스키마 검증으로 해결한다.
 *  - 기본 모델은 비용·품질 균형이 좋은 `claude-sonnet-5-5`.
 *  - 이 파일은 `server-only`이므로 API 키가 클라이언트 번들로 나가지 않는다.
 */

export const DEFAULT_CLAUDE_MODEL = "claude-sonnet-5-5";
export const DEFAULT_MAX_TOKENS = 8_000;

let anthropicClient: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (anthropicClient) {
    return anthropicClient;
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY가 설정되지 않았습니다. .env.local(또는 Vercel 환경변수)을 확인하세요.",
    );
  }

  anthropicClient = new Anthropic({ apiKey });
  return anthropicClient;
}

export function getModel(): string {
  return process.env.CLAUDE_MODEL ?? DEFAULT_CLAUDE_MODEL;
}

export type CompletionParams = {
  /** 역할·규칙을 담은 시스템 프롬프트 */
  system: string;
  /** 사용자 프롬프트(문서 텍스트 포함) */
  prompt: string;
  maxTokens?: number;
  model?: string;
};

/** 텍스트 블록만 이어 붙여 문자열로 돌려준다(thinking 블록 등은 제외). */
function joinTextBlocks(message: Anthropic.Message): string {
  return message.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
}

export type CompletionResult = {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  stopReason: Anthropic.Message["stop_reason"];
  durationMs: number;
};

/**
 * 한 번의 Messages API 호출로 텍스트를 받는다.
 * 브리핑 JSON 생성처럼 "완성된 응답"이 필요할 때 사용한다.
 */
export async function completeText({
  system,
  prompt,
  maxTokens = DEFAULT_MAX_TOKENS,
  model = getModel(),
}: CompletionParams): Promise<CompletionResult> {
  const startedAt = Date.now();

  const message = await getAnthropic().messages.create({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: prompt }],
  });

  return {
    text: joinTextBlocks(message),
    model,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    stopReason: message.stop_reason,
    durationMs: Date.now() - startedAt,
  };
}

/**
 * 토큰 단위 스트리밍. 진행 표시(SSE)나 긴 응답에 사용한다.
 *
 * @example
 * for await (const delta of streamText({ system, prompt })) {
 *   controller.enqueue(encoder.encode(delta));
 * }
 */
export async function* streamText({
  system,
  prompt,
  maxTokens = DEFAULT_MAX_TOKENS,
  model = getModel(),
}: CompletionParams): AsyncGenerator<string, void, unknown> {
  const stream = getAnthropic().messages.stream({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: prompt }],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      yield event.delta.text;
    }
  }
}
