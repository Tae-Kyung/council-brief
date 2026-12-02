import "server-only";

import { z } from "zod";

/**
 * 브리핑 JSON 구조화 스키마 (PRD 4개 섹션).
 *
 * Claude가 생성한 JSON을 이 스키마로 검증한다.
 * 검증 실패 시 1회 재생성을 시도하고, 그래도 실패하면 `failed` 처리한다.
 */

const PageRefsSchema = z.array(z.number().int().positive());

// ① 핵심 쟁점
const KeyIssueSchema = z.object({
  title: z.string().min(1),
  body: z.string().min(1),
  why_it_matters: z.string().min(1),
  page_refs: PageRefsSchema.min(1),
});

// ② 예산 증감
const BudgetItemSchema = z.object({
  project: z.string().min(1),
  department: z.string().nullable().default(""),
  prev_year: z.number().nullable(),
  this_year: z.number().nullable(),
  delta: z.number().nullable(),
  delta_pct: z.number().nullable(),
  note: z.string().nullable().default(""),
  page_refs: PageRefsSchema,
});

const BudgetTotalSchema = z.object({
  prev_year: z.number().nullable(),
  this_year: z.number().nullable(),
  delta: z.number().nullable(),
  delta_pct: z.number().nullable(),
});

const BudgetChangesSchema = z.object({
  total: BudgetTotalSchema,
  items: z.array(BudgetItemSchema).min(1),
});

// ③ 체크포인트
const CheckpointSchema = z.object({
  title: z.string().min(1),
  comparison: z.string().min(1),
  risk: z.string().min(1),
  action: z.string().min(1),
  page_refs: PageRefsSchema,
});

// ④ 송곳 질의
const QuestionSchema = z.object({
  question: z.string().min(1),
  intent: z.string().min(1),
  evidence: z.string().min(1),
  page_refs: PageRefsSchema.min(1),
});

export const BriefingSchema = z.object({
  headline: z.string().min(1).max(100),
  key_issues: z.array(KeyIssueSchema).length(3),
  budget_changes: BudgetChangesSchema,
  checkpoints: z.array(CheckpointSchema).length(3),
  questions: z.array(QuestionSchema).length(5),
  confidence: z.enum(["high", "medium", "low"]),
  warnings: z.array(z.string()),
});

export type BriefingData = z.infer<typeof BriefingSchema>;
export type KeyIssue = z.infer<typeof KeyIssueSchema>;
export type BudgetItem = z.infer<typeof BudgetItemSchema>;
export type Checkpoint = z.infer<typeof CheckpointSchema>;
export type Question = z.infer<typeof QuestionSchema>;

/**
 * 페이지 번호가 실제 문서 범위 내인지 검증하고,
 * 벗어나는 항목의 page_refs를 빈 배열로 대체하고 warnings에 기록한다.
 */
export function validatePageRefs(
  data: BriefingData,
  totalPages: number,
): BriefingData {
  const warnings = [...data.warnings];
  const isValid = (p: number) => p >= 1 && p <= totalPages;

  function filterRefs(refs: number[], context: string): number[] {
    const invalid = refs.filter((p) => !isValid(p));
    if (invalid.length > 0) {
      warnings.push(`${context}: 근거 페이지 ${invalid.join(", ")}이(가) 문서 범위(1~${totalPages})를 벗어납니다.`);
      return refs.filter(isValid);
    }
    return refs;
  }

  return {
    ...data,
    key_issues: data.key_issues.map((issue, i) => ({
      ...issue,
      page_refs: filterRefs(issue.page_refs, `쟁점 ${i + 1}`),
    })),
    budget_changes: {
      ...data.budget_changes,
      items: data.budget_changes.items.map((item, i) => ({
        ...item,
        page_refs: filterRefs(item.page_refs, `예산 항목 ${i + 1}`),
      })),
    },
    checkpoints: data.checkpoints.map((cp, i) => ({
      ...cp,
      page_refs: filterRefs(cp.page_refs, `체크포인트 ${i + 1}`),
    })),
    questions: data.questions.map((q, i) => ({
      ...q,
      page_refs: filterRefs(q.page_refs, `질의 ${i + 1}`),
    })),
    warnings,
  };
}
