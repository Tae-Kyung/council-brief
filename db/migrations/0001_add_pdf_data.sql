-- 원본 PDF 바이너리 저장용 컬럼 추가
-- 사용자가 원본 예산서를 다운로드할 수 있도록 한다.
ALTER TABLE public.briefings ADD COLUMN IF NOT EXISTS pdf_data bytea;

COMMENT ON COLUMN public.briefings.pdf_data IS '업로드된 원본 PDF 바이너리. 다운로드 기능에 사용.';
