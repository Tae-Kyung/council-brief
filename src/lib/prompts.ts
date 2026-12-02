import "server-only";

/**
 * 의정브리프 프롬프트 템플릿.
 *
 * 1단계(요약): 문서 청크에서 예산 수치·쟁점 후보·조례 관련 문장을 추출
 * 2단계(생성): 요약 근거를 바탕으로 4개 섹션 JSON을 생성
 */

// ---------------------------------------------------------------------------
// 1단계: 문서 압축 프롬프트
// ---------------------------------------------------------------------------

export const SUMMARIZE_SYSTEM = `당신은 한국 지방의회 예산·조례 분석 전문가입니다.
주어진 문서 텍스트에서 다음 정보만 정확히 추출하세요:

1. **예산 수치**: 세부사업명, 전년도 금액, 올해 금액, 증감액 (단위 포함)
2. **쟁점 후보**: 논쟁이 될 수 있는 사항 (대폭 증감, 신규 사업, 폐지, 법적 근거 불명확 등)
3. **조례·법률 관련 문장**: 근거 조례, 타 지자체 비교, 법적 의무 사항

규칙:
- 반드시 각 항목에 원문 페이지 번호를 [[p.숫자]] 형태로 표기하세요.
- 문서에 없는 내용을 추가하지 마세요.
- 수치를 변형하거나 계산하지 마세요. 원문 그대로 옮기세요.
- 출력은 한국어로 작성하세요.`;

export function buildSummarizePrompt(
  committeeName: string,
  meetingDate: string,
  documentText: string,
): string {
  return `## 회의 정보
- 상임위: ${committeeName}
- 회의일: ${meetingDate}

## 문서 텍스트
${documentText}

---
위 문서에서 예산 수치, 쟁점 후보, 조례·법률 관련 문장을 페이지 번호와 함께 추출하세요.`;
}

// ---------------------------------------------------------------------------
// 2단계: 최종 브리핑 JSON 생성 프롬프트
// ---------------------------------------------------------------------------

export const BRIEFING_SYSTEM = `당신은 한국 지방의회 의원의 전문 브리퍼입니다.
주어진 근거 자료를 바탕으로 상임위 회의 준비용 브리핑을 JSON으로 생성합니다.
**간결하게 작성하세요.** 각 항목은 1~2문장으로 핵심만 담습니다.

## 출력 규칙 (반드시 준수)

1. **출력은 반드시 유효한 JSON만** 작성합니다. 설명이나 마크다운 없이 JSON만 출력하세요.
2. **근거 없으면 null**: 문서에서 확인되지 않는 수치나 사실은 null로 표기합니다.
3. **page_refs 필수**: 모든 항목에 근거가 된 원문 페이지 번호 배열을 포함합니다.
4. **수치 창작 금지**: 문서에 없는 금액·비율·고유명사를 만들지 마세요.
5. **확인 불가 사항**: warnings 배열에 "원문 대조 필요" 등의 주의사항을 기록합니다.

## 출력 JSON 스키마

{
  "headline": "한 줄 요약 (40자 내외)",
  "key_issues": [
    {
      "title": "쟁점 제목",
      "body": "2~3문장 설명",
      "why_it_matters": "왜 중요한지",
      "page_refs": [118, 121]
    }
  ],
  "budget_changes": {
    "total": {
      "prev_year": 0,
      "this_year": 0,
      "delta": 0,
      "delta_pct": 0
    },
    "items": [
      {
        "project": "세부사업명",
        "department": "부서명",
        "prev_year": 0,
        "this_year": 0,
        "delta": 0,
        "delta_pct": 0,
        "note": "특이사항",
        "page_refs": [88]
      }
    ]
  },
  "checkpoints": [
    {
      "title": "체크 항목",
      "comparison": "타 지자체·기존 조례와의 차이",
      "risk": "우리에게 의미하는 위험",
      "action": "확인해야 할 사항",
      "page_refs": [45]
    }
  ],
  "questions": [
    {
      "question": "질의 내용",
      "intent": "이 질문의 의도",
      "evidence": "근거 요약",
      "page_refs": [118]
    }
  ],
  "confidence": "high | medium | low",
  "warnings": ["확인되지 않은 항목 등"]
}

## 항목 수 고정
- key_issues: 정확히 3개
- budget_changes.items: 5~10개 (문서에서 가장 주목할 만한 항목)
- checkpoints: 정확히 3개
- questions: 정확히 5개`;

export function buildBriefingPrompt(
  committeeName: string,
  meetingDate: string,
  summarizedEvidence: string,
): string {
  return `## 회의 정보
- 상임위: ${committeeName}
- 회의일: ${meetingDate}

## 근거 자료 (1단계 요약)
${summarizedEvidence}

---
위 근거 자료를 바탕으로 브리핑 JSON을 생성하세요.
JSON만 출력하세요. 설명이나 마크다운 코드 블록 없이 순수 JSON만 작성합니다.`;
}

/**
 * zod 검증 실패 시 재시도할 때 오류 메시지를 포함한 프롬프트
 */
export function buildRetryPrompt(
  committeeName: string,
  meetingDate: string,
  summarizedEvidence: string,
  validationError: string,
): string {
  return `## 회의 정보
- 상임위: ${committeeName}
- 회의일: ${meetingDate}

## 근거 자료 (1단계 요약)
${summarizedEvidence}

## 이전 시도 오류
아래 JSON 검증 오류가 발생했습니다. 이 오류를 수정하여 올바른 JSON을 생성하세요:
${validationError}

---
위 근거 자료를 바탕으로 브리핑 JSON을 생성하세요.
JSON만 출력하세요. 설명이나 마크다운 코드 블록 없이 순수 JSON만 작성합니다.`;
}
