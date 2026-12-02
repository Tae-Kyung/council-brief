#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

const envPath = resolve(import.meta.dirname, "..", ".env.local");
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

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

await client.connect();

// vector 확장 확인
const { rows: ext } = await client.query(`SELECT extname, extversion FROM pg_extension WHERE extname = 'vector'`);
if (ext.length > 0) {
  console.log(`[check] pgvector installed: v${ext[0].extversion}`);

  // embedding 컬럼 추가 시도
  try {
    await client.query(`ALTER TABLE public.document_chunks ADD COLUMN IF NOT EXISTS embedding vector(1536)`);
    console.log("[check] embedding column added/exists");
  } catch (e) {
    console.log("[check] embedding column error:", e.message);
  }

  // HNSW 인덱스 추가 시도
  try {
    await client.query(`CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx ON public.document_chunks USING hnsw (embedding vector_cosine_ops)`);
    console.log("[check] embedding index created/exists");
  } catch (e) {
    console.log("[check] embedding index error:", e.message);
  }
} else {
  console.log("[check] pgvector NOT installed");
}

// 테이블 상태 확인
const { rows: cols } = await client.query(
  `SELECT column_name, data_type, udt_name FROM information_schema.columns WHERE table_name = 'document_chunks' ORDER BY ordinal_position`
);
console.log("[check] document_chunks columns:", cols.map(c => `${c.column_name}(${c.udt_name})`).join(", "));

await client.end();
