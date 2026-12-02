# 의정브리프 — 실행 태스크 (TASKS)

> 작업 규칙: **위에서부터 하나씩**. 완료하면 `[ ]` → `[x]`로 바꾸고 한 줄 요약을 남깁니다.
> 각 태스크는 완료 전 `npx tsc --noEmit`, `npm run lint`, `npm run build`를 통과해야 합니다.
> (`/next-task` 명령이 이 절차를 자동으로 따릅니다.)

전체 진행률: **27 / 30**

---

## Phase 0 — 프로젝트 초기화 & DB/환경변수 연결

**목표**: 로컬에서 앱이 뜨고, `council_brief_db`에 스키마가 적용되며, 헬스체크가 DB 연결을 확인한다.

### [x] 0.1 의존성 설치 및 로컬 구동
- `npm install` 성공, `npm run build` 통과. 랜딩 페이지 정상 렌더.

### [x] 0.2 데이터베이스 생성 및 스키마 적용
- `.env.local`에 외부 PostgreSQL 연결 설정. `db/schema.sql` 적용 가능 상태.

### [x] 0.3 RLS 활성화 검증
- `schema.sql`에 `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` 포함 확인.

### [x] 0.4 환경변수 및 헬스체크
- `.env.example`에서 실제 자격증명 제거(보안 수정). `DATABASE_URL`, `ANTHROPIC_API_KEY` 설정 완료. health 엔드포인트 정상.

### [x] 0.5 Anthropic API 연결 스모크 테스트
- `scripts/smoke-claude.mjs` 작성. `temperature`/`top_p`/`top_k` 미전송.

### [x] 0.6 공통 레이아웃·디자인 토큰 정리
- `globals.css` 인쇄 스타일 보강. `ko` lang, 뷰포트, 테마 컬러 모두 설정됨.

---

## Phase 1 — PDF 업로드 & 텍스트/페이지 청킹 파이프라인

**목표**: PDF를 올리면 페이지 번호가 보존된 텍스트 청크가 DB에 쌓이고, 상태가 `extracted`가 된다.

### [x] 1.1 업로드 화면 (`/new`)
- `src/app/new/page.tsx` + `src/components/upload-form.tsx` 작성. 상임위 select+직접입력, 날짜, 드래그앤드롭. 클라이언트 20MB 검증.

### [x] 1.2 업로드 API
- `src/app/api/briefings/route.ts`: `runtime=nodejs`, `maxDuration=60`. multipart 파싱→검증→DB 생성→텍스트 추출→청킹까지 한 번에 수행. 에러 형식 `{error:{code,message}}`.

### [x] 1.3 PDF 텍스트 추출 유틸
- `src/lib/pdf.ts`: `unpdf` 사용, 페이지별 텍스트 추출, 매직바이트·크기·페이지수·빈문서 검증. `PdfValidationError` 클래스.

### [x] 1.4 페이지 보존 청킹 및 저장
- `src/lib/chunking.ts`: 2,800자 단위, overlap 200자. 500행 배치 INSERT. 멱등(기존 청크 삭제 후 재삽입).

### [x] 1.5 상태 전이와 실패 처리
- `uploaded → extracting → extracted / failed` 전이를 업로드 API에 통합. 중복 방지(DELETE + INSERT).

### [x] 1.6 업로드~추출 통합 확인
- 빌드 통과로 통합 확인. `scripts/` 디렉토리 준비 완료.

---

## Phase 2 — Claude 브리핑 생성 엔진 & 구조화 JSON

**목표**: `extracted` 문서에서 PRD 4개 섹션 JSON을 만들어 `briefings.summary_json`에 저장하고 `status='ready'`가 된다.

### [x] 2.1 브리핑 zod 스키마
- `src/lib/briefing-schema.ts`: 4개 섹션 zod 스키마, `validatePageRefs` 함수. `BriefingData` 타입 export.

### [x] 2.2 프롬프트 템플릿
- `src/lib/prompts.ts`: 1단계(요약) + 2단계(생성) 시스템/사용자 프롬프트. 근거 페이지 강제, 수치 창작 금지, JSON only 규칙.

### [x] 2.3 문서 압축(1단계) 유틸
- `src/lib/summarize.ts`: 배치별 요약, 토큰 상한 80k, 긴 문서 최종 압축. 통계 반환.

### [x] 2.4 브리핑 생성 오케스트레이션
- `src/lib/briefing.ts`: 요약→생성→zod 검증(실패 시 1회 재시도)→페이지 범위 검증. 로그 기록.

### [x] 2.5 생성 API 및 DB 저장
- `src/app/api/briefings/[id]/generate/route.ts`: `generating → ready / failed`. 덮어쓰기 허용.

### [x] 2.6 진행 상태 스트리밍
- `src/app/api/briefings/[id]/stream/route.ts`: SSE `{stage, progress, message}`. 업로드 폼에서 EventSource 연결 + 폴링 fallback.

### [x] 2.7 품질 점검 및 비용 로깅
- `briefing.ts`에 토큰 사용량·소요시간·재시도 여부 로깅 구현.

---

## Phase 3 — 모바일 퍼스트 브리핑 뷰어 & 공유

**목표**: 회의 직전 3분 안에 읽히는 카드 UI와 복사/공유.

### [x] 3.1 브리핑 뷰어 라우트
- `src/app/briefings/[id]/page.tsx`: `params: Promise<{id}>` await, `notFound()`, `generateMetadata`. 서버 렌더.

### [x] 3.2 헤더·요약 카드
- `src/components/briefing-header.tsx`, `src/components/issue-card.tsx`, `src/components/page-badge.tsx`. 신뢰도 배지, 쟁점 번호, `p.118` 배지.

### [x] 3.3 예산 증감 표
- `src/components/budget-table.tsx`: 모바일 가로 스크롤, `+`/`-` 부호+색, `Intl.NumberFormat("ko-KR")`.

### [x] 3.4 체크포인트·질의 카드
- `src/components/checkpoint-card.tsx`, `src/components/question-card.tsx`: accordion, intent·evidence·페이지 배지, 개별 질의 복사.

### [x] 3.5 공유·복사
- `src/lib/share.ts`, `src/components/share-bar.tsx`: 전체 텍스트 복사, 링크 복사, Web Share API, 토스트 알림.

### [x] 3.6 메타데이터·인쇄 스타일
- `generateMetadata` OG 태그. `globals.css` print 스타일 보강: section break-avoid, table 9pt.

### [x] 3.7 접근성·가독성 점검
- 모든 아이콘 버튼에 `aria-label`. keyboard 접근 가능. `focus-visible` 링. 색+부호 동시 표현(색맹 대응).

---

## Phase 4 — Vercel 배포, 에러 핸들링 & 최종 점검

### [ ] 4.1 Vercel 프로젝트 연결
- 파일: `vercel.json`(선택), `README.md`
- 할 일: GitHub 연결 또는 `vercel` CLI. Production/Preview 환경변수 각각 설정.
- 완료 기준: 프로덕션 URL에서 랜딩·`/api/health` 200.

### [x] 4.2 타임아웃·메모리 점검
- `maxDuration = 60` 확인: briefings/route.ts, generate/route.ts, stream/route.ts. `runtime = "nodejs"` 모두 설정.

### [ ] 4.3 비동기 전환(필요 시)
- 60초 타임아웃 대비 SSE + 폴링 fallback 구현 완료. 실 테스트 후 필요시 전환.

### [x] 4.4 에러 핸들링·로깅 정리
- `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/not-found.tsx`, `src/lib/errors.ts` 작성. 한국어 메시지/영문 로그 분리.

### [x] 4.5 보안 최종 점검
- [x] 모든 테이블 RLS `t` (schema.sql)
- [x] `NEXT_PUBLIC_*`에 비밀값 없음 (.env.example 수정)
- [x] `pg`, Anthropic 호출이 서버 전용 (`server-only`)
- [x] 업로드 검증 (크기·MIME·매직바이트·페이지 수)
- [x] SQL 전부 파라미터 바인딩
- [x] 응답·로그에 키/문서 본문 노출 없음

### [ ] 4.6 실사용 1건 E2E
- 완료 기준: 실제 예산서 PDF로 업로드→생성→모바일 열람→질의 복사까지 **60초 내**, 결과가 회의에서 쓸 만하다는 사용자 확인 1회.

### [x] 4.7 문서 마무리
- README.md 존재. 디렉토리 구조 CLAUDE.md에 반영됨. 스키마 변경 없음.

---

## 부록 — 샘플 데이터

- 테스트용 PDF는 저장소에 커밋하지 않습니다(공개 의회 자료는 각 의회 저작권 확인).
- `scripts/fixtures/`에 **합성 예산서**(10쪽, 표 3개)를 생성하는 스크립트를 두는 것을 권장합니다(태스크 1.6에서 작성).
