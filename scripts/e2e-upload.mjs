#!/usr/bin/env node
/**
 * E2E 업로드 → 추출 → 브리핑 생성 테스트
 * 실행: node scripts/e2e-upload.mjs
 * 전제: dev 서버가 localhost:3000에서 실행 중
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const pdfPath = resolve(import.meta.dirname, "fixtures", "sample-budget.pdf");
const pdfBuffer = readFileSync(pdfPath);

console.log(`[e2e] PDF size: ${pdfBuffer.length} bytes`);
console.log(`[e2e] target: ${BASE}`);

// 1. 업로드
console.log("\n=== Step 1: Upload ===");
const form = new FormData();
form.set("committee_name", "예산결산특별위원회");
form.set("meeting_date", "2026-12-03");
form.set("title", "2027년도 예산안 검토");
form.set("file", new File([pdfBuffer], "sample-budget.pdf", { type: "application/pdf" }));

const t0 = Date.now();
const uploadRes = await fetch(`${BASE}/api/briefings`, {
  method: "POST",
  body: form,
});

const uploadData = await uploadRes.json();
console.log(`[e2e] status: ${uploadRes.status}`);
console.log(`[e2e] response:`, JSON.stringify(uploadData, null, 2));

if (!uploadRes.ok) {
  console.error("[e2e] UPLOAD FAILED");
  process.exit(1);
}

const briefingId = uploadData.id;
console.log(`[e2e] briefingId: ${briefingId}`);
console.log(`[e2e] upload+extract took ${Date.now() - t0}ms`);

// 2. 브리핑 생성
console.log("\n=== Step 2: Generate Briefing ===");
const t1 = Date.now();
const genRes = await fetch(`${BASE}/api/briefings/${briefingId}/generate`, {
  method: "POST",
});

const genData = await genRes.json();
console.log(`[e2e] status: ${genRes.status}`);
console.log(`[e2e] generate took ${Date.now() - t1}ms`);

if (!genRes.ok) {
  console.error("[e2e] GENERATE FAILED:", JSON.stringify(genData));
  process.exit(1);
}

console.log(`[e2e] stats:`, JSON.stringify(genData.stats, null, 2));

// 3. 결과 조회
console.log("\n=== Step 3: Fetch Result ===");
const getRes = await fetch(`${BASE}/api/briefings/${briefingId}`);
const result = await getRes.json();

console.log(`[e2e] status: ${result.status}`);
console.log(`[e2e] title: ${result.title}`);
console.log(`[e2e] page_count: ${result.page_count}`);

if (result.summary_json) {
  const summary = typeof result.summary_json === "string"
    ? JSON.parse(result.summary_json)
    : result.summary_json;

  console.log(`\n[e2e] === BRIEFING RESULT ===`);
  console.log(`headline: ${summary.headline}`);
  console.log(`confidence: ${summary.confidence}`);
  console.log(`key_issues: ${summary.key_issues?.length}`);
  console.log(`budget_items: ${summary.budget_changes?.items?.length}`);
  console.log(`checkpoints: ${summary.checkpoints?.length}`);
  console.log(`questions: ${summary.questions?.length}`);
  console.log(`warnings: ${summary.warnings?.length}`);

  if (summary.key_issues) {
    console.log("\n--- Key Issues ---");
    summary.key_issues.forEach((issue, i) => {
      console.log(`  ${i + 1}. ${issue.title} (p.${issue.page_refs?.join(", p.")})`);
    });
  }

  if (summary.questions) {
    console.log("\n--- Questions ---");
    summary.questions.forEach((q, i) => {
      console.log(`  Q${i + 1}. ${q.question} (p.${q.page_refs?.join(", p.")})`);
    });
  }

  if (summary.warnings?.length > 0) {
    console.log("\n--- Warnings ---");
    summary.warnings.forEach(w => console.log(`  - ${w}`));
  }
}

const totalMs = Date.now() - t0;
console.log(`\n[e2e] TOTAL TIME: ${totalMs}ms (${(totalMs / 1000).toFixed(1)}s)`);
console.log(`[e2e] View at: ${BASE}/briefings/${briefingId}`);

if (totalMs < 60000) {
  console.log("[e2e] PASS - within 60s target");
} else {
  console.log("[e2e] WARN - exceeded 60s target");
}
