-- ============================================================================
-- 의정브리프 (council-brief) — PostgreSQL 스키마 v0.1
-- 대상: PostgreSQL 15+ with pgvector (Supabase / Neon / Vercel Postgres 호환)
-- 적용: npm run db:setup   (또는 psql "$DATABASE_URL" -f db/schema.sql)
--
-- 설계 원칙
--  1) 모든 테이블에 RLS를 켠다. 정책이 없으면 anon/authenticated는 전부 차단된다.
--  2) 앱 서버는 테이블 소유자(또는 service_role)로 접속해 RLS를 우회한다.
--     → 브라우저에서 DB로 직접 접근하는 경로를 만들지 않는다.
--  3) 이 파일은 멱등(idempotent)하게 작성되어 여러 번 실행해도 안전하다.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 0. 확장
-- ---------------------------------------------------------------------------
-- pgvector: document_chunks.embedding (1536차원)
--   · Supabase는 기본 제공, Neon은 pgvector 지원 브랜치 필요,
--     Vercel Postgres(Neon 기반)도 pgvector 확장을 지원한다.
--   · 확장 생성 권한이 없으면 대시보드에서 먼저 활성화한 뒤 이 파일을 실행한다.
CREATE EXTENSION IF NOT EXISTS vector;

-- gen_random_uuid()
--   · PostgreSQL 13+ 는 pgcrypto 없이도 gen_random_uuid()를 내장 제공한다.
--   · Supabase 등에서 명시적으로 필요하면 아래 주석을 해제한다.
-- CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. briefings — 업로드 1건 = 1행
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.briefings (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title           text        NOT NULL,
  committee_name  text        NOT NULL,
  meeting_date    date        NOT NULL,
  source_filename text        NOT NULL,
  page_count      integer     NOT NULL DEFAULT 0 CHECK (page_count >= 0),
  summary_json    jsonb,                          -- AI 브리핑 결과 (docs/PRD.md 4장 스키마)
  status          text        NOT NULL DEFAULT 'uploaded'
                              CHECK (status IN ('uploaded', 'extracting', 'extracted',
                                                'generating', 'ready', 'failed')),
  -- 아래 3개는 brief 요구 컬럼 외에 운영에 필요한 최소 확장이다.
  owner_id        uuid,                           -- Supabase Auth 연결 시 auth.uid() 저장(현재 NULL 허용)
  error_message   text,                           -- status='failed' 일 때 사용자에게 보여줄 한국어 메시지
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE  public.briefings IS '상임위·예산서 1건의 업로드/생성 상태와 AI 브리핑 결과';
COMMENT ON COLUMN public.briefings.summary_json IS 'PRD 4장 구조화 JSON (key_issues, budget_changes, checkpoints, questions)';
COMMENT ON COLUMN public.briefings.owner_id IS '다중 사용자 도입 시 auth.uid(). MVP에서는 NULL 허용';
COMMENT ON COLUMN public.briefings.source_filename IS '원본 파일명만 저장한다(경로 저장 금지)';

-- ---------------------------------------------------------------------------
-- 2. document_chunks — 페이지 번호를 보존한 텍스트 조각
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.document_chunks (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  briefing_id uuid        NOT NULL REFERENCES public.briefings(id) ON DELETE CASCADE,
  page_number integer     NOT NULL CHECK (page_number > 0),
  content     text        NOT NULL CHECK (length(content) > 0),
  embedding   vector(1536),                        -- 선택: 임베딩 도입 시 채운다(MVP는 NULL 허용)
  created_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE  public.document_chunks IS 'PDF 페이지별 텍스트 청크. page_number로 원문 페이지를 역추적한다';
COMMENT ON COLUMN public.document_chunks.embedding IS 'pgvector 1536차원. 임베딩 미사용 시 NULL';

-- ---------------------------------------------------------------------------
-- 3. 인덱스
-- ---------------------------------------------------------------------------
-- 목록: 최신순
CREATE INDEX IF NOT EXISTS briefings_created_at_idx
  ON public.briefings (created_at DESC);

-- 필터: 상임위별 + 회의일 정렬
CREATE INDEX IF NOT EXISTS briefings_committee_meeting_idx
  ON public.briefings (committee_name, meeting_date DESC);

-- 페이지 순회 / 브리핑 단위 삭제
CREATE INDEX IF NOT EXISTS document_chunks_briefing_page_idx
  ON public.document_chunks (briefing_id, page_number);

-- 벡터 검색(HNSW). pgvector 0.5.0+ 필요.
--   · ivfflat은 데이터가 충분히 쌓인 뒤(수천 행 이상) 만드는 편이 정확도가 좋다.
--   · HNSW는 빈 테이블에도 만들 수 있어 스타터 기본값으로 사용한다.
CREATE INDEX IF NOT EXISTS document_chunks_embedding_idx
  ON public.document_chunks USING hnsw (embedding vector_cosine_ops);

-- (선택) 키워드 검색이 필요할 때: 간단한 전문 검색 인덱스.
--   한국어 형태소 분석은 기본 제공되지 않으므로 'simple' 설정으로 토큰 정확 일치만 지원한다.
-- CREATE INDEX IF NOT EXISTS document_chunks_content_fts_idx
--   ON public.document_chunks USING gin (to_tsvector('simple', content));

-- ---------------------------------------------------------------------------
-- 4. updated_at 자동 갱신
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS briefings_set_updated_at ON public.briefings;
CREATE TRIGGER briefings_set_updated_at
  BEFORE UPDATE ON public.briefings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. RLS (Row Level Security) — 필수
-- ---------------------------------------------------------------------------
ALTER TABLE public.briefings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

-- 참고
--  · RLS를 켜면 정책이 없는 역할의 접근은 전부 거부된다(anon/authenticated 기본 차단).
--  · 테이블 소유자(postgres)와 service_role은 기본적으로 RLS를 우회하므로
--    서버(Next.js Route Handler / Server Action)는 정상 동작한다.
--  · FORCE ROW LEVEL SECURITY 는 소유자까지 제한하므로 사용하지 않는다.
--    (Supabase SQL 편집기·마이그레이션이 막힐 수 있음)

-- 5-1. Supabase Auth(auth.uid())를 붙일 때 바로 쓸 수 있는 정책 템플릿.
--      auth 스키마가 없는 일반 Postgres(Neon/Vercel Postgres)에서는 자동으로 건너뛴다.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'auth' AND p.proname = 'uid'
  ) THEN
    -- 테이블/시퀀스 권한
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.briefings TO authenticated';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_chunks TO authenticated';

    -- briefings: 자기 것만 조회/생성/수정/삭제
    EXECUTE 'DROP POLICY IF EXISTS briefings_select_own ON public.briefings';
    EXECUTE 'CREATE POLICY briefings_select_own ON public.briefings
               FOR SELECT TO authenticated
               USING (owner_id = auth.uid())';

    EXECUTE 'DROP POLICY IF EXISTS briefings_insert_own ON public.briefings';
    EXECUTE 'CREATE POLICY briefings_insert_own ON public.briefings
               FOR INSERT TO authenticated
               WITH CHECK (owner_id = auth.uid())';

    EXECUTE 'DROP POLICY IF EXISTS briefings_update_own ON public.briefings';
    EXECUTE 'CREATE POLICY briefings_update_own ON public.briefings
               FOR UPDATE TO authenticated
               USING (owner_id = auth.uid())
               WITH CHECK (owner_id = auth.uid())';

    EXECUTE 'DROP POLICY IF EXISTS briefings_delete_own ON public.briefings';
    EXECUTE 'CREATE POLICY briefings_delete_own ON public.briefings
               FOR DELETE TO authenticated
               USING (owner_id = auth.uid())';

    -- document_chunks: 부모 briefing의 소유자만 접근
    EXECUTE 'DROP POLICY IF EXISTS document_chunks_select_own ON public.document_chunks';
    EXECUTE 'CREATE POLICY document_chunks_select_own ON public.document_chunks
               FOR SELECT TO authenticated
               USING (EXISTS (
                 SELECT 1 FROM public.briefings b
                 WHERE b.id = document_chunks.briefing_id
                   AND b.owner_id = auth.uid()
               ))';

    EXECUTE 'DROP POLICY IF EXISTS document_chunks_insert_own ON public.document_chunks';
    EXECUTE 'CREATE POLICY document_chunks_insert_own ON public.document_chunks
               FOR INSERT TO authenticated
               WITH CHECK (EXISTS (
                 SELECT 1 FROM public.briefings b
                 WHERE b.id = document_chunks.briefing_id
                   AND b.owner_id = auth.uid()
               ))';

    EXECUTE 'DROP POLICY IF EXISTS document_chunks_delete_own ON public.document_chunks';
    EXECUTE 'CREATE POLICY document_chunks_delete_own ON public.document_chunks
               FOR DELETE TO authenticated
               USING (EXISTS (
                 SELECT 1 FROM public.briefings b
                 WHERE b.id = document_chunks.briefing_id
                   AND b.owner_id = auth.uid()
               ))';

    RAISE NOTICE 'Supabase Auth 정책(auth.uid())을 적용했습니다.';
  ELSE
    RAISE NOTICE 'auth 스키마가 없어 Auth 정책을 건너뜁니다. RLS는 켜져 있고 기본값은 전면 차단입니다.';
  END IF;
END;
$$;

-- 5-2. 단일 사용자 MVP에서 "브라우저에서 Supabase로 직접 조회"를 허용하려면
--      (권장하지 않음) 아래를 참고해 anon 정책을 추가한다.
--      권장 방식은 모든 접근을 Next.js 서버 경유로 두는 것이다.
-- CREATE POLICY briefings_anon_demo ON public.briefings
--   FOR SELECT TO anon USING (false);   -- 명시적 차단. 열어야 할 때만 true로 바꾼다.

-- ---------------------------------------------------------------------------
-- 6. 적용 확인 (필요할 때 주석을 풀어 실행)
-- ---------------------------------------------------------------------------
-- SELECT relname, relrowsecurity
--   FROM pg_class
--  WHERE relname IN ('briefings', 'document_chunks');
--
-- SELECT column_name, data_type, udt_name
--   FROM information_schema.columns
--  WHERE table_name = 'document_chunks' ORDER BY ordinal_position;
--
-- SELECT indexname FROM pg_indexes
--  WHERE tablename IN ('briefings', 'document_chunks');
