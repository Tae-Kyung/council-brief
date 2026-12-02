#!/usr/bin/env node
/**
 * Anthropic Claude 연결 스모크 테스트.
 * 실행: node scripts/smoke-claude.mjs
 *
 * .env.local에서 ANTHROPIC_API_KEY를 읽어 1문장 요청을 보내고,
 * 응답과 토큰 사용량을 로그에 남긴다.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// .env.local 수동 로드 (dotenv 없이)
const envPath = resolve(import.meta.dirname, "..", ".env.local");
try {
  const lines = readFileSync(envPath, "utf-8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
} catch {
  console.error(".env.local을 찾을 수 없습니다.");
  process.exit(1);
}

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.error("ANTHROPIC_API_KEY가 설정되지 않았습니다.");
  process.exit(1);
}

const model = process.env.CLAUDE_MODEL ?? "claude-sonnet-5-5";

const body = {
  model,
  max_tokens: 64,
  messages: [{ role: "user", content: "ping" }],
};

console.log(`[smoke] model=${model}`);

const res = await fetch("https://api.anthropic.com/v1/messages", {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
  },
  body: JSON.stringify(body),
});

if (!res.ok) {
  const text = await res.text();
  console.error(`[smoke] HTTP ${res.status}: ${text}`);
  process.exit(1);
}

const data = await res.json();
const text = data.content
  ?.filter((b) => b.type === "text")
  .map((b) => b.text)
  .join("");

console.log(`[smoke] response: ${text}`);
console.log(`[smoke] usage: input=${data.usage?.input_tokens} output=${data.usage?.output_tokens}`);
console.log("[smoke] pong");
