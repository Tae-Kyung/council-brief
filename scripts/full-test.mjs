#!/usr/bin/env node
/**
 * 포괄적 E2E 테스트 — 사용자 시나리오 기반
 * 실행: node scripts/full-test.mjs [base_url]
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.argv[2] ?? "https://council-brief-1zdk.vercel.app";
const pdfPath = resolve(import.meta.dirname, "fixtures", "sample-budget.pdf");
const pdfBuffer = readFileSync(pdfPath);

let passed = 0;
let failed = 0;

function ok(name) { passed++; console.log(`  ✓ ${name}`); }
function fail(name, detail) { failed++; console.log(`  ✗ ${name}: ${detail}`); }
function assert(cond, name, detail = "") {
  if (cond) ok(name);
  else fail(name, detail);
}

async function fetchJson(url, opts) {
  const res = await fetch(url, opts);
  let body = null;
  const text = await res.text();
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, headers: res.headers, body, ok: res.ok };
}

console.log(`\nTarget: ${BASE}\n`);

// ========================================================================
// TC1: 헬스체크
// ========================================================================
console.log("TC1: 헬스체크");
{
  const r = await fetchJson(`${BASE}/api/health`);
  assert(r.status === 200, "health 200");
  assert(r.body?.ok === true, "db up", JSON.stringify(r.body));
}

// ========================================================================
// TC2: 페이지 렌더링
// ========================================================================
console.log("\nTC2: 페이지 렌더링");
{
  const home = await fetch(`${BASE}/`);
  assert(home.status === 200, "홈페이지 200");

  const newPage = await fetch(`${BASE}/new`);
  assert(newPage.status === 200, "/new 페이지 200");

  const notFound = await fetch(`${BASE}/briefings/00000000-0000-0000-0000-000000000000`);
  assert(notFound.status === 404, "존재하지 않는 브리핑 404");

  const randomPage = await fetch(`${BASE}/nonexistent-page`);
  assert(randomPage.status === 404, "존재하지 않는 경로 404");
}

// ========================================================================
// TC3: 업로드 검증 — 필수값 누락
// ========================================================================
console.log("\nTC3: 업로드 검증 — 필수값 누락");
{
  // 파일 없이
  const form1 = new FormData();
  form1.set("committee_name", "테스트위원회");
  form1.set("meeting_date", "2026-12-03");
  const r1 = await fetchJson(`${BASE}/api/briefings`, { method: "POST", body: form1 });
  assert(r1.status === 400, "파일 없으면 400", r1.body?.error?.code);
  assert(r1.body?.error?.code === "MISSING_FILE", "MISSING_FILE 코드");

  // 상임위명 없이
  const form2 = new FormData();
  form2.set("meeting_date", "2026-12-03");
  form2.set("file", new File([pdfBuffer], "test.pdf", { type: "application/pdf" }));
  const r2 = await fetchJson(`${BASE}/api/briefings`, { method: "POST", body: form2 });
  assert(r2.status === 400, "상임위명 없으면 400", r2.body?.error?.code);

  // 회의일자 없이
  const form3 = new FormData();
  form3.set("committee_name", "테스트위원회");
  form3.set("file", new File([pdfBuffer], "test.pdf", { type: "application/pdf" }));
  const r3 = await fetchJson(`${BASE}/api/briefings`, { method: "POST", body: form3 });
  assert(r3.status === 400, "회의일자 없으면 400", r3.body?.error?.code);
}

// ========================================================================
// TC4: 업로드 검증 — 잘못된 파일
// ========================================================================
console.log("\nTC4: 업로드 검증 — 잘못된 파일");
{
  // 비PDF 파일 (MIME 위조)
  const form1 = new FormData();
  form1.set("committee_name", "테스트위원회");
  form1.set("meeting_date", "2026-12-03");
  form1.set("file", new File([new Uint8Array([0x50, 0x4B])], "test.zip", { type: "application/pdf" }));
  const r1 = await fetchJson(`${BASE}/api/briefings`, { method: "POST", body: form1 });
  assert(r1.status === 400, "매직바이트 불일치 400", r1.body?.error?.code);

  // 텍스트 없는 미니 PDF (너무 작아서 텍스트 추출 실패)
  const tinyPdf = Buffer.from("%PDF-1.0\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 3 3]/Parent 2 0 R>>endobj\nxref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n190\n%%EOF", "latin1");
  const form2 = new FormData();
  form2.set("committee_name", "테스트위원회");
  form2.set("meeting_date", "2026-12-03");
  form2.set("file", new File([tinyPdf], "empty.pdf", { type: "application/pdf" }));
  const r2 = await fetchJson(`${BASE}/api/briefings`, { method: "POST", body: form2 });
  assert(r2.status === 400, "빈 PDF 400", r2.body?.error?.message);
}

// ========================================================================
// TC5: 정상 업로드 + 추출
// ========================================================================
console.log("\nTC5: 정상 업로드 + 추출");
let briefingId;
{
  const form = new FormData();
  form.set("committee_name", "예산결산특별위원회");
  form.set("meeting_date", "2026-12-03");
  form.set("title", "풀테스트 브리핑");
  form.set("file", new File([pdfBuffer], "sample-budget.pdf", { type: "application/pdf" }));

  const t0 = Date.now();
  const r = await fetchJson(`${BASE}/api/briefings`, { method: "POST", body: form });
  const elapsed = Date.now() - t0;

  assert(r.status === 201, "업로드 201");
  assert(r.body?.id, "id 반환됨");
  assert(r.body?.status === "extracted", "status=extracted", r.body?.status);
  assert(r.body?.pageCount === 10, "10페이지 추출", r.body?.pageCount);
  assert(r.body?.chunks > 0, "청크 생성됨", r.body?.chunks);
  assert(elapsed < 30000, "업로드+추출 30초 이내", elapsed + "ms");

  briefingId = r.body?.id;
  console.log(`  → briefingId: ${briefingId}, ${elapsed}ms`);
}

// ========================================================================
// TC6: 단건 조회
// ========================================================================
console.log("\nTC6: 단건 조회");
{
  const r = await fetchJson(`${BASE}/api/briefings/${briefingId}`);
  assert(r.status === 200, "조회 200");
  assert(r.body?.title === "풀테스트 브리핑", "제목 일치");
  assert(r.body?.committee_name === "예산결산특별위원회", "상임위명 일치");
  assert(r.body?.status === "extracted", "status=extracted");
}

// ========================================================================
// TC7: PDF 다운로드
// ========================================================================
console.log("\nTC7: PDF 다운로드");
{
  const r = await fetch(`${BASE}/api/briefings/${briefingId}/download`);
  assert(r.status === 200, "다운로드 200");
  assert(r.headers.get("content-type") === "application/pdf", "content-type PDF");
  const buf = await r.arrayBuffer();
  assert(buf.byteLength === pdfBuffer.length, "파일 크기 일치", buf.byteLength);
}

// ========================================================================
// TC8: 존재하지 않는 브리핑 API
// ========================================================================
console.log("\nTC8: 존재하지 않는 브리핑 API");
{
  const fakeId = "00000000-0000-0000-0000-000000000000";
  const r1 = await fetchJson(`${BASE}/api/briefings/${fakeId}`);
  assert(r1.status === 404, "GET 404");

  const r2 = await fetchJson(`${BASE}/api/briefings/${fakeId}`, { method: "DELETE" });
  assert(r2.status === 404, "DELETE 404");

  const r3 = await fetchJson(`${BASE}/api/briefings/${fakeId}/generate`, { method: "POST" });
  assert(r3.status === 404, "GENERATE 404");

  const r4 = await fetch(`${BASE}/api/briefings/${fakeId}/download`);
  assert(r4.status === 404, "DOWNLOAD 404");
}

// ========================================================================
// TC9: 브리핑 AI 생성 (SSE stream 방식)
// ========================================================================
console.log("\nTC9: 브리핑 AI 생성 via SSE stream");
{
  const t0 = Date.now();
  const streamRes = await fetch(`${BASE}/api/briefings/${briefingId}/stream`);
  assert(streamRes.status === 200, "stream 연결 200");

  const reader = streamRes.body.getReader();
  const decoder = new TextDecoder();
  let lastStage = "";
  let streamDone = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const text = decoder.decode(value, { stream: true });
    const lines = text.split("\n");
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      try {
        const data = JSON.parse(line.slice(6));
        if (data.stage === "heartbeat") continue;
        lastStage = data.stage;
        console.log(`  → SSE: ${data.stage} ${data.progress ?? ""}% ${data.message ?? ""}`);
        if (data.stage === "ready") {
          streamDone = true;
          break;
        }
        if (data.stage === "failed") {
          streamDone = true;
          break;
        }
      } catch {}
    }
    if (streamDone) break;
  }

  const elapsed = Date.now() - t0;
  assert(lastStage === "ready", "stream 완료=ready", lastStage);
  console.log(`  → stream 완료: ${elapsed}ms`);
}

// ========================================================================
// TC10: 생성 결과 검증
// ========================================================================
console.log("\nTC10: 생성 결과 검증");
{
  const r = await fetchJson(`${BASE}/api/briefings/${briefingId}`);
  assert(r.body?.status === "ready", "status=ready");

  const s = typeof r.body?.summary_json === "string"
    ? JSON.parse(r.body.summary_json) : r.body?.summary_json;

  if (s) {
    assert(typeof s.headline === "string" && s.headline.length > 0, "headline 존재");
    assert(s.key_issues?.length === 3, "쟁점 3개", s.key_issues?.length);
    assert(s.budget_changes?.items?.length >= 5, "예산 항목 5개 이상", s.budget_changes?.items?.length);
    assert(s.checkpoints?.length === 3, "체크포인트 3개", s.checkpoints?.length);
    assert(s.questions?.length === 5, "질의 5개", s.questions?.length);
    assert(["high", "medium", "low"].includes(s.confidence), "confidence 유효", s.confidence);
    assert(Array.isArray(s.warnings), "warnings 배열");

    // 근거 페이지 존재 확인
    const hasPageRefs = s.questions.every(q => q.page_refs?.length > 0);
    assert(hasPageRefs, "모든 질의에 page_refs 존재");

    // 페이지 범위 확인 (1~10)
    const allRefs = s.questions.flatMap(q => q.page_refs);
    const inRange = allRefs.every(p => p >= 1 && p <= 10);
    assert(inRange, "page_refs 범위 1~10", allRefs.join(","));
  } else {
    fail("summary_json 파싱 실패");
  }
}

// ========================================================================
// TC11: 뷰어 페이지 렌더링
// ========================================================================
console.log("\nTC11: 뷰어 페이지 렌더링");
{
  const r = await fetch(`${BASE}/briefings/${briefingId}`);
  assert(r.status === 200, "뷰어 200");
  const html = await r.text();
  assert(html.includes("풀테스트 브리핑"), "제목이 HTML에 포함");
  assert(html.includes("예산결산특별위원회"), "상임위명이 HTML에 포함");
  assert(html.includes("핵심 쟁점"), "쟁점 섹션 존재");
  assert(html.includes("송곳 질의"), "질의 섹션 존재");
}

// ========================================================================
// TC12: 브리핑 목록에 표시
// ========================================================================
console.log("\nTC12: 브리핑 목록");
{
  const r = await fetchJson(`${BASE}/api/briefings`);
  assert(r.status === 200, "목록 200");
  const found = r.body?.briefings?.some(b => b.id === briefingId);
  assert(found, "새 브리핑이 목록에 존재");
}

// ========================================================================
// TC13: 삭제
// ========================================================================
console.log("\nTC13: 삭제");
{
  const r = await fetchJson(`${BASE}/api/briefings/${briefingId}`, { method: "DELETE" });
  assert(r.status === 200, "삭제 200");
  assert(r.body?.deleted === true, "deleted=true");

  // 삭제 확인
  const r2 = await fetchJson(`${BASE}/api/briefings/${briefingId}`);
  assert(r2.status === 404, "삭제 후 404");

  // 다운로드도 404
  const r3 = await fetch(`${BASE}/api/briefings/${briefingId}/download`);
  assert(r3.status === 404, "삭제 후 다운로드 404");
}

// ========================================================================
// 결과 요약
// ========================================================================
console.log(`\n${"=".repeat(50)}`);
console.log(`결과: ${passed} passed, ${failed} failed / ${passed + failed} total`);
if (failed === 0) {
  console.log("🎉 ALL TESTS PASSED");
} else {
  console.log("❌ SOME TESTS FAILED");
  process.exit(1);
}
