/**
 * 애플리케이션 에러 계층.
 *
 * - 사용자 메시지: 한국어
 * - 개발 로그: 영문 (문서 본문 제외)
 */

/** API 에러 응답 구조 */
export type ApiError = {
  error: {
    code: string;
    message: string;
  };
};

export function apiError(code: string, message: string, status: number): Response {
  const body: ApiError = { error: { code, message } };
  return Response.json(body, { status });
}

export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class BriefingGenerationError extends AppError {
  constructor(message: string) {
    super(message, "BRIEFING_GENERATION_FAILED", 500);
    this.name = "BriefingGenerationError";
  }
}
