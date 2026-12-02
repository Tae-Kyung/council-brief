import type { BriefingData } from "@/lib/briefing-schema";

/**
 * 공유용 텍스트 생성.
 * 카톡/메신저 붙여넣기를 위한 순수 텍스트 형식.
 */

export function buildShareText(
  briefing: BriefingData,
  meta: { title: string; committeeName: string; meetingDate: string },
): string {
  const lines: string[] = [];

  lines.push(`[의정브리프] ${meta.title}`);
  lines.push(`${meta.committeeName} | ${meta.meetingDate}`);
  lines.push("");

  // 한 줄 요약
  lines.push(`> ${briefing.headline}`);
  lines.push("");

  // 핵심 쟁점
  lines.push("--- 핵심 쟁점 ---");
  briefing.key_issues.forEach((issue, i) => {
    lines.push(`${i + 1}. ${issue.title}`);
    lines.push(`   ${issue.body}`);
    if (issue.page_refs.length > 0) {
      lines.push(`   (p.${issue.page_refs.join(", p.")})`);
    }
  });
  lines.push("");

  // 송곳 질의
  lines.push("--- 송곳 질의 ---");
  briefing.questions.forEach((q, i) => {
    lines.push(`Q${i + 1}. ${q.question}`);
    lines.push(`   의도: ${q.intent}`);
    if (q.page_refs.length > 0) {
      lines.push(`   근거: p.${q.page_refs.join(", p.")}`);
    }
  });
  lines.push("");

  lines.push("* 이 브리핑은 AI가 생성한 검토 보조 자료입니다. 최종 판단은 원문 대조 후 이용하세요.");

  return lines.join("\n");
}

/** 개별 질의 복사용 텍스트 */
export function buildQuestionText(
  question: BriefingData["questions"][number],
  index: number,
): string {
  const lines = [
    `Q${index + 1}. ${question.question}`,
    `의도: ${question.intent}`,
    `근거: ${question.evidence}`,
  ];
  if (question.page_refs.length > 0) {
    lines.push(`참조: p.${question.page_refs.join(", p.")}`);
  }
  return lines.join("\n");
}
