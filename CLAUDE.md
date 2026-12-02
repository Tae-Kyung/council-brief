# CLAUDE.md — 의정브리프 (council-brief)

이 문서는 Claude Code가 이 저장소에서 작업할 때 따르는 **프로젝트 하네스**입니다.
모든 작업은 이 문서 → `docs/TASKS.md` → `docs/PRD.md` 순서로 확인한 뒤 진행합니다.

---

## 1. 프로젝트 개요

**의정브리프(council-brief)** 는 바쁜 지방의원 — 특히 상임위를 여러 개 겸임하는 기초의원 — 을 위한
**「상임위·예산서 10분 AI 브리핑」** 서비스입니다.

- 입력: 상임위명 + 회의일자 + 안건/예산서 PDF
- 출력: ① 핵심 쟁점 3가지 ② 전년 대비 예산 증감 요약표 ③ 타 지자체·기존 조례 대비 체크포인트
  ④ 상임위 송곳 질의 5개(근거 페이지 번호 포함)
- 형태: 회의 직전 스마트폰으로 3분 안에 읽는 카드형 모바일 웹 + 카톡/링크 공유용 텍스트 복사

### 목표 (MVP)

| 항목 | 목표 |
| --- | --- |
| 속도 | PDF 업로드 후 **60초 이내** 브리핑 카드 생성 |
| 가독성 | 모바일(375px) 기준 스크롤 3분 이내 독해 |
| 신뢰 | 모든 주장에 **근거 페이지 번호** 표기 (환각 방지) |
| 범위 | 1인 사용 MVP. 다중 사용자 권한·의회 크롤링은 v2 |

> 제품 요구사항의 단일 진실 공급원은 `docs/PRD.md`입니다. 기획이 바뀌면 PRD를 먼저 고치고 코드를 고칩니다.

---

## 2. 기술 스택

| 레이어 | 선택 | 비고 |
| --- | --- | --- |
| 프레임워크 | Next.js 16 (App Router, Turbopack 기본) | `next build`가 Turbopack으로 동작 |
| 언어 | TypeScript 5.9 (`strict: true`) | `any` 금지, `unknown` + 좁히기 |
| UI | React 19 + Tailwind CSS v4 | v4는 `@theme` 기반, `tailwind.config.js` 없음 |
| 아이콘 | lucide-react | |
| DB | PostgreSQL + pgvector | Supabase / Neon / Vercel Postgres 호환 |
| DB 드라이버 | `pg` (node-postgres) | 서버 런타임 전용, `serverExternalPackages`에 등록됨 |
| PDF 파싱 | `unpdf` | 서버리스 환경에서 worker 없이 동작 |
| LLM | Anthropic Claude API (`@anthropic-ai/sdk` v1) | 기본 모델 `claude-sonnet-5-5` |
| 검증 | `zod` | LLM JSON 출력 검증 + 업로드 입력 검증 |
| 배포 | Vercel | Node.js 런타임, 함수 타임아웃 고려 |

### 주의: SDK/프레임워크 버전 특성

- **Next.js 16**: `next lint`가 제거되었습니다. 린트는 `eslint .`(flat config)로 실행합니다.
  `cookies()`, `headers()`, `params`, `searchParams`는 반드시 `await` 합니다(동기 접근 제거됨).
- **Anthropic SDK v1 / API 버전 `2026-10-21`**: `temperature`, `top_p`, `top_k`는 **전송하면 400 오류**입니다.
  샘플링 파라미터를 코드에 넣지 마세요. 모델 ID는 `claude-sonnet-5-5`(비용/품질 균형)를 기본으로 씁니다.

---

## 3. 디렉토리 구조

```
council-brief/
├── CLAUDE.md                  # 이 문서 (에이전트 하네스)
├── AGENTS.md                  # 다른 코딩 에이전트용 진입점 (CLAUDE.md 안내)
├── README.md                  # 사람이 읽는 실행 가이드
├── .claude/
│   ├── settings.json          # 권한·환경 기본값
│   └── commands/
│       ├── next-task.md       # /next-task : 다음 미완료 태스크 구현
│       └── verify.md          # /verify    : 배포 가능 상태 점검
├── db/
│   └── schema.sql             # 테이블 + 인덱스 + RLS
├── docs/
│   ├── PRD.md                 # 제품 요구사항 정의서
│   └── TASKS.md               # 단계별 태스크 체크리스트 (작업 큐)
├── src/
│   ├── app/
│   │   ├── layout.tsx         # 루트 레이아웃 (한국어, 모바일 뷰포트)
│   │   ├── page.tsx           # 랜딩/대시보드 플레이스홀더
│   │   ├── globals.css        # Tailwind v4 진입점 + 디자인 토큰
│   │   └── api/
│   │       └── health/route.ts# DB 연결 확인용 헬스체크
│   └── lib/
│       ├── db.ts              # Postgres 풀/쿼리 유틸
│       └── claude.ts          # Anthropic 클라이언트/모델/호출 유틸
├── .env.example
├── .gitignore
├── eslint.config.mjs
├── next-env.d.ts
├── next.config.ts
├── package.json
├── postcss.config.mjs
└── tsconfig.json
```

앞으로 추가될 경로(태스크에서 생성):

```
src/app/new/page.tsx                     # 업로드 폼 (Phase 1)
src/app/briefings/[id]/page.tsx          # 브리핑 뷰어 (Phase 3)
src/app/api/briefings/route.ts           # 업로드/생성 API (Phase 1~2)
src/app/api/briefings/[id]/route.ts      # 단건 조회/삭제
src/lib/pdf.ts                           # PDF 텍스트 추출·청킹 (Phase 1)
src/lib/briefing-schema.ts               # zod 스키마 (Phase 2)
src/lib/prompts.ts                       # 프롬프트 템플릿 (Phase 2)
src/components/                          # UI 컴포넌트
db/migrations/NNNN_*.sql                 # 스키마 변경 이력
```

---

## 4. 코딩 컨벤션

### 4.1 언어

- **UI 문구·주석·문서는 한국어**, **코드 식별자는 영문**.
  - 변수/함수/타입/DB 컬럼: `camelCase`(TS), `snake_case`(SQL)
  - 컴포넌트·타입: `PascalCase`, 파일: `kebab-case.tsx`
  - 사용자에게 보이는 에러 메시지는 한국어, 로그는 영문(검색·집계 편의)
- 날짜는 DB에 `timestamptz`(UTC)로 저장하고 화면에서 `Asia/Seoul`로 표시합니다.
- 금액은 원 단위 정수(`bigint`/`number`)로 다루고, 표시할 때만 `Intl.NumberFormat("ko-KR")`.

### 4.2 TypeScript

- `strict: true` 고정. `any` 대신 `unknown` + 타입 가드.
- 외부 데이터(LLM 응답, 업로드 메타데이터, DB row)는 **경계에서 zod로 검증**합니다.
- 타입 전용 import는 `import type { ... }`.
- 경로 별칭은 `@/*` → `src/*`. 상대경로 3단계 이상은 쓰지 않습니다.

### 4.3 Server Actions vs Route Handlers — 반드시 구분

| 용도 | 선택 | 규칙 |
| --- | --- | --- |
| 폼 제출, 단순 mutation (상태 변경 후 리다이렉트) | **Server Action** (`"use server"`) | `src/app/**/actions.ts`에 모읍니다. `revalidatePath`로 화면 갱신 |
| 파일 업로드(multipart), 외부 API가 부르는 엔드포인트, 스트리밍 응답 | **Route Handler** (`src/app/api/**/route.ts`) | `export const runtime = "nodejs"`. 파일 크기 제한·타임아웃 명시 |
| 조회(GET) | Server Component에서 직접 `db.ts` 호출 | 별도 API를 만들지 않습니다 |

- Route Handler는 **항상 `NextResponse.json()`** 으로 응답하고, 실패 시 `{ error: { code, message } }` 형태를 유지합니다.
- 브라우저에서 비밀키가 필요한 호출을 직접 하지 않습니다. 모든 LLM·DB 호출은 서버에서만.

### 4.4 UI

- **모바일 퍼스트**: 기준 375px. `sm:` 이상에서만 여백을 늘립니다.
- 카드 단위 정보 구조 유지(한 카드 = 한 주제). 긴 문단 금지.
- Tailwind 유틸리티 클래스만 사용. 임의 색상은 `globals.css`의 `@theme` 토큰으로 추가.
- 접근성: 인터랙티브 요소는 `<button>`/`<a>`, 아이콘만 있는 버튼에는 `aria-label`.

---

## 5. 데이터베이스 & 보안 규칙 (강제)

1. **RLS 필수**: 새 테이블을 만들면 같은 마이그레이션에서 반드시
   `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` 를 실행합니다. RLS 없는 테이블은 리뷰에서 반려합니다.
2. **`service_role` 키 / `DATABASE_URL`은 절대 클라이언트로 나가지 않습니다.**
   - `NEXT_PUBLIC_` 접두사가 붙은 환경변수에 DB·LLM 비밀값을 넣지 마세요.
   - `src/lib/db.ts`, `src/lib/claude.ts`는 `import "server-only";`로 보호합니다.
3. **모든 SQL은 파라미터 바인딩**을 사용합니다. 문자열 연결로 쿼리를 만들지 않습니다.
   - 동적 정렬/테이블명이 필요하면 화이트리스트로 검증 후 삽입.
4. **PDF 업로드 검증** (서버에서 반드시 재검증):
   - MIME `application/pdf`, 확장자 `.pdf`
   - 크기 ≤ **20MB** (`MAX_UPLOAD_MB`)
   - 매직 바이트 `%PDF-` 확인
   - 페이지 수 ≤ **300**
   - 파일명은 저장하지 않고 `source_filename`에 원본 이름만 기록(경로 traversal 금지)
5. **개인정보 최소화**: 의정자료는 공개 자료가 원칙이나, 업로드 파일에 주민번호·연락처가 섞일 수 있습니다.
   로그에 문서 본문을 남기지 않고, 길이·해시만 남깁니다.
6. `.env*` 파일은 커밋 금지. `.claude/settings.json`의 deny 규칙으로도 읽기를 막아 두었습니다.
7. 삭제는 소프트 삭제가 원칙이며, 실제 삭제는 사용자 요청 시에만 `ON DELETE CASCADE`로 수행합니다.

---

## 6. Vercel 배포 규칙

- **함수 타임아웃**: 기본 목표는 요청 1건 **60초 이내**. 무거운 경로는 `export const maxDuration = 60;`
  (Pro 플랜은 최대 300초까지 가능하나, Hobby 기준으로 설계합니다.)
- **PDF 파싱**: 메모리 사용이 큰 작업입니다. `unpdf`를 쓰고, 20MB/300페이지 상한을 서버에서 강제합니다.
  파싱은 한 요청에서 한 파일만 처리합니다.
- **LLM 스트리밍**: 브리핑 생성은 30~60초가 걸릴 수 있습니다.
  - Route Handler에서 `ReadableStream`으로 진행 상황을 흘려보내고, 클라이언트는 `EventSource`/`fetch` 스트림으로 받습니다.
  - `export const dynamic = "force-dynamic";`, `export const runtime = "nodejs";` 를 명시합니다.
  - Edge 런타임은 사용하지 않습니다(`pg` 미지원).
- **60초를 넘길 것 같으면** 생성을 비동기 작업으로 분리합니다(v2: QStash/Inngest + 폴링). MVP에서는
  "청크 요약 → 최종 생성" 2단계로 토큰을 줄여 60초 안에 끝내는 것을 우선합니다.
- 환경변수는 Vercel 대시보드에서 **Production / Preview 별도**로 설정하고, `NEXT_PUBLIC_APP_URL`은
  프리뷰 도메인에 맞춰 바꿉니다.
- 배포 후 `/api/health`가 `{ ok: true }`를 반환하는지 확인합니다.

---

## 7. Claude Code 작업 워크플로우

1. `docs/TASKS.md`를 열어 **가장 위의 미완료(`[ ]`) 태스크 하나**를 고릅니다. (`/next-task` 사용)
2. 태스크의 "파일" 항목에 적힌 경로에만 우선 손을 대고, 범위를 넘는 리팩터링은 하지 않습니다.
3. 구현 후 **완료 기준(Acceptance Criteria)** 을 하나씩 확인합니다.
4. 아래 검증을 **반드시** 통과시킵니다.

   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

5. 통과하면 `docs/TASKS.md`의 체크박스를 `[ ]` → `[x]`로 바꾸고, 태스크 아래에 한 줄 요약을 남깁니다.
6. 커밋 메시지는 `feat(phase1): PDF 업로드 라우트 구현` 처럼 **Phase 범위 + 동사**로 시작합니다.
7. 막히면 추측으로 우회하지 말고, `docs/TASKS.md`에 `> ⚠️ 블로커: ...`를 남기고 사용자에게 보고합니다.

### 금지 사항

- `docs/PRD.md`의 범위를 넘는 기능(권한 관리, 의회 크롤링)을 임의로 추가하지 않습니다.
- 마이그레이션 없이 스키마를 바꾸지 않습니다. 변경은 `db/migrations/`에 새 파일로 추가합니다.
- `npm audit fix --force`, 메이저 버전 임의 업그레이드를 하지 않습니다.
- 실제 API 키를 코드·문서·테스트 픽스처에 넣지 않습니다.

---

## 8. 자주 쓰는 명령

```bash
npm run dev          # 로컬 개발 (http://localhost:3000)
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm run build        # 프로덕션 빌드 (Turbopack)
npm run verify       # typecheck + lint + build 한 번에
npm run db:setup     # psql "$DATABASE_URL" -f db/schema.sql
curl localhost:3000/api/health   # DB 연결 확인
```

## 9. 참고

- PRD: `docs/PRD.md`
- 태스크 큐: `docs/TASKS.md`
- 스키마: `db/schema.sql`
- 실행 가이드: `README.md`
