#!/usr/bin/env node
/**
 * DB 스키마 적용 스크립트 (psql 없이 node-postgres로 실행)
 * pgvector가 없으면 embedding 없이 테이블을 만든다.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

// .env.local 수동 로드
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

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL이 설정되지 않았습니다.");
  process.exit(1);
}

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  console.log("[schema] connecting...");
  await client.connect();

  // vector 확장 확인
  const { rows: extRows } = await client.query(
    `SELECT 1 FROM pg_extension WHERE extname = 'vector'`
  );
  let hasVector = extRows.length > 0;
  if (!hasVector) {
    try {
      await client.query("CREATE EXTENSION IF NOT EXISTS vector");
      hasVector = true;
      console.log("[schema] pgvector created");
    } catch {
      console.log("[schema] pgvector unavailable — embedding column will be skipped");
    }
  } else {
    console.log("[schema] pgvector already installed");
  }

  // briefings 테이블
  console.log("[schema] creating briefings...");
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.briefings (
      id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
      title           text        NOT NULL,
      committee_name  text        NOT NULL,
      meeting_date    date        NOT NULL,
      source_filename text        NOT NULL,
      page_count      integer     NOT NULL DEFAULT 0 CHECK (page_count >= 0),
      summary_json    jsonb,
      status          text        NOT NULL DEFAULT 'uploaded'
                                  CHECK (status IN ('uploaded', 'extracting', 'extracted',
                                                    'generating', 'ready', 'failed')),
      owner_id        uuid,
      error_message   text,
      created_at      timestamptz NOT NULL DEFAULT now(),
      updated_at      timestamptz NOT NULL DEFAULT now()
    )
  `);

  // document_chunks 테이블
  console.log("[schema] creating document_chunks...");
  if (hasVector) {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.document_chunks (
        id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
        briefing_id uuid        NOT NULL REFERENCES public.briefings(id) ON DELETE CASCADE,
        page_number integer     NOT NULL CHECK (page_number > 0),
        content     text        NOT NULL CHECK (length(content) > 0),
        embedding   vector(1536),
        created_at  timestamptz NOT NULL DEFAULT now()
      )
    `);
  } else {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.document_chunks (
        id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
        briefing_id uuid        NOT NULL REFERENCES public.briefings(id) ON DELETE CASCADE,
        page_number integer     NOT NULL CHECK (page_number > 0),
        content     text        NOT NULL CHECK (length(content) > 0),
        created_at  timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  // 인덱스
  console.log("[schema] creating indexes...");
  await client.query(`CREATE INDEX IF NOT EXISTS briefings_created_at_idx ON public.briefings (created_at DESC)`);
  await client.query(`CREATE INDEX IF NOT EXISTS briefings_committee_meeting_idx ON public.briefings (committee_name, meeting_date DESC)`);
  await client.query(`CREATE INDEX IF NOT EXISTS document_chunks_briefing_page_idx ON public.document_chunks (briefing_id, page_number)`);

  if (hasVector) {
    try {
      await client.query(`CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx ON public.document_chunks USING hnsw (embedding vector_cosine_ops)`);
    } catch (e) {
      console.log("[schema] embedding index skipped:", e.message);
    }
  }

  // updated_at 트리거
  console.log("[schema] creating trigger...");
  await client.query(`
    CREATE OR REPLACE FUNCTION public.set_updated_at()
    RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN NEW.updated_at := now(); RETURN NEW; END; $$
  `);
  await client.query(`DROP TRIGGER IF EXISTS briefings_set_updated_at ON public.briefings`);
  await client.query(`
    CREATE TRIGGER briefings_set_updated_at
    BEFORE UPDATE ON public.briefings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()
  `);

  // RLS
  console.log("[schema] enabling RLS...");
  await client.query(`ALTER TABLE public.briefings ENABLE ROW LEVEL SECURITY`);
  await client.query(`ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY`);

  // 확인
  const { rows: tables } = await client.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
  );
  console.log("[schema] tables:", tables.map((r) => r.tablename).join(", "));

  const { rows: rls } = await client.query(
    `SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('briefings','document_chunks')`
  );
  console.log("[schema] RLS:", rls.map((r) => `${r.relname}=${r.relrowsecurity ? "ON" : "OFF"}`).join(", "));

  const { rows: cols } = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'briefings' ORDER BY ordinal_position`
  );
  console.log("[schema] briefings columns:", cols.map(c => c.column_name).join(", "));

  const { rows: cols2 } = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'document_chunks' ORDER BY ordinal_position`
  );
  console.log("[schema] document_chunks columns:", cols2.map(c => c.column_name).join(", "));

  console.log("[schema] DONE!");
}

try {
  await run();
} catch (err) {
  console.error("[schema] error:", err.message);
  process.exit(1);
} finally {
  await client.end();
}
