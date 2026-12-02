# 의정브리프 (council-brief)

> **수백 쪽 예산서를, 회의 직전 10분의 카드 4장으로.**
> 상임위를 여러 개 겸임하는 지방의원을 위한 「상임위·예산서 10분 AI 브리핑」 MVP 스타터입니다.

PDF를 올리면 Claude가 **① 핵심 쟁점 3가지 ② 전년 대비 예산 증감표 ③ 타 지자체·기존 조례 대비 체크포인트
④ 송곳 질의 5개** 를 근거 페이지 번호와 함께 정리하고, 스마트폰에서 3분 안에 읽히는 카드 UI로 보여줍니다.

이 저장소는 **바로 개발을 이어갈 수 있는 출발점**입니다. 제품 문서, DB 스키마, Claude Code 슬래시 커맨드가
이미 들어 있고, `docs/TASKS.md`의 체크리스트를 Phase 단위로 하나씩 지워 나가면 됩니다.

---

## 1. 지금 들어 있는 것

| 파일 | 설명 |
| --- | --- |
| `CLAUDE.md` | Claude Code 프로젝트 하네스 — 컨벤션·보안·배포 규칙 |
| `.claude/settings.json` | 권한 기본값 (`.env` 읽기 차단 포함) |
| `.claude/commands/next-task.md` | `/next-task` — 다음 미완료 태스크 구현 + 검증 + 체크 |
| `.claude/commands/verify.md` | `/verify` — tsc → lint → build + 보안 체크 |
| `docs/PRD.md` | 제품 요구사항 정의서 (문제·기능·지표·리스크) |
| `docs/TASKS.md` | Phase 0~4, 30개 태스크 체크리스트 |
| `db/schema.sql` | `briefings`, `document_chunks` + 인덱스 + RLS |
| `src/app/*` | 랜딩/대시보드 플레이스홀더, 레이아웃, 디자인 토큰 |
| `src/lib/db.ts` | Postgres 연결 풀·쿼리·트랜잭션 헬퍼 |
| `src/lib/claude.ts` | Anthropic 클라이언트·모델·스트리밍 헬퍼 |
| `src/app/api/health/route.ts` | DB 연결 확인용 헬스체크 |

---

## 2. 준비물

| 항목 | 요구 사항 | 확인 명령 |
| --- | --- | --- |
| Node.js | **20.9 이상** (Next.js 16 최소) | `node -v` |
| npm | 10 이상 | `npm -v` |
| PostgreSQL | 15 이상 + **pgvector** | 아래 3장 |
| Anthropic API 키 | <https://console.anthropic.com/> | — |
| Vercel 계정 | 배포 시 | — |
| Claude Code | 개발 진행 시 | `claude --version` |

> **pgvector 지원 DB 추천**
> - **Supabase** — pgvector 기본 제공, 무료 티어로 시작하기 가장 쉬움
> - **Neon** — pgvector 지원 브랜치 선택 필요, Vercel 연동이 편함
> - **Vercel Postgres** — Vercel 프로젝트에서 바로 생성
> - 로컬: `docker run -d --name council-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 pgvector/pgvector:pg16`

---

## 3. 5분 안에 로컬에서 띄우기

### 3-1. 압축 풀기

```bash
unzip council-brief-starter.zip
cd council-brief
```

### 3-2. 의존성 설치

```bash
npm install
```

> Node 20.9 미만이면 설치 단계에서 경고가 나옵니다. `nvm install 22 && nvm use 22` 로 맞춰 주세요.

### 3-3. 환경변수 설정

```bash
cp .env.example .env.local
```

`.env.local`을 열어 값을 채웁니다.

```bash
# 필수
DATABASE_URL=postgresql://...        # Supabase/Neon/Vercel/로컬 연결 문자열
ANTHROPIC_API_KEY=sk-ant-...         # Claude API 키
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> ⚠️ `DATABASE_URL`과 `ANTHROPIC_API_KEY`는 **서버 전용**입니다. 변수명 앞에 `NEXT_PUBLIC_`을 붙이지 마세요.
> 붙이는 순간 브라우저로 키가 노출됩니다.

### 3-4. 데이터베이스 스키마 적용

```bash
# psql이 없다면 DB 대시보드의 SQL 편집기에 db/schema.sql 내용을 붙여넣어도 됩니다.
npm run db:setup
```

적용 확인:

```sql
select relname, relrowsecurity
from pg_class
where relname in ('briefings', 'document_chunks');
-- 두 행 모두 relrowsecurity = true 여야 합니다.
```

### 3-5. 개발 서버 실행

```bash
npm run dev
```

- 앱: <http://localhost:3000>
- 헬스체크: <http://localhost:3000/api/health> → `{"ok":true,"db":"up",...}`

`{"ok":false,"db":"down"}` 이 나오면 `DATABASE_URL`, SSL, pgvector 확장 여부를 확인하세요.

---

## 4. Claude Code로 개발 이어가기

### 4-1. 설치 및 실행

```bash
npm install -g @anthropic-ai/claude-code   # 최초 1회
cd council-brief
claude
```

처음 실행하면 로그인 안내가 나옵니다. 프로젝트 폴더에서 실행해야 `CLAUDE.md`와 `.claude/` 설정을 읽습니다.

### 4-2. 첫 명령

```
/next-task
```

그러면 Claude Code가:

1. `docs/TASKS.md`에서 **가장 처음 나오는 미완료 태스크**를 고르고
2. `CLAUDE.md` 규칙(RLS, 서버 전용 키, Server Action/Route Handler 구분)을 확인한 뒤
3. 해당 파일만 구현하고
4. `npx tsc --noEmit` → `npm run lint` → `npm run build` 를 통과시킨 후
5. 체크박스를 `[x]`로 바꾸고 결과를 보고합니다.

특정 태스크만 하고 싶으면 인자를 줍니다.

```
/next-task 1.3
/next-task 2
```

### 4-3. 배포 전 점검

```
/verify
```

타입 검사, 린트, 프로덕션 빌드와 함께 보안 체크리스트(RLS, 키 노출, 업로드 검증, SQL 바인딩)를 확인합니다.
`/verify --fix` 는 린트 자동 수정을 먼저 시도합니다.

### 4-4. 작업 순서 (권장)

| 순서 | 내용 | 결과 |
| --- | --- | --- |
| Phase 0 | 환경·DB·헬스체크 | `npm run dev` 정상, `/api/health` ok |
| Phase 1 | PDF 업로드·텍스트 추출 | 업로드 → `extracted` |
| Phase 2 | Claude 브리핑 생성 | `summary_json` 저장, `ready` |
| Phase 3 | 모바일 뷰·공유 | 375px 열람, 질의 복사 |
| Phase 4 | Vercel 배포 | 실사용 1건 60초 내 생성 |

각 태스크의 파일 경로와 완료 기준(Acceptance Criteria)은 `docs/TASKS.md`에 있습니다.

---

## 5. 자주 쓰는 명령

```bash
npm run dev          # 개발 서버 (Turbopack)
npm run build        # 프로덕션 빌드
npm run start        # 빌드 결과 실행
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm run verify       # typecheck + lint + build
npm run db:setup     # psql "$DATABASE_URL" -f db/schema.sql
```

> **Next.js 16 참고**: `next lint`는 제거되었습니다. 린트는 `eslint .`(flat config)로 실행합니다.
> `params`, `searchParams`, `cookies()`, `headers()`는 반드시 `await` 해야 합니다.

---

## 6. Vercel 배포

### 6-1. CLI로 배포

```bash
npm i -g vercel
vercel link
vercel env add DATABASE_URL production
vercel env add ANTHROPIC_API_KEY production
vercel env add NEXT_PUBLIC_APP_URL production
vercel --prod
```

### 6-2. GitHub 연동

1. 저장소를 GitHub에 push
2. Vercel → **Add New Project** → 저장소 선택
3. **Environment Variables**에 위 3개 값 입력 (Production / Preview 각각)
4. Deploy

### 6-3. 배포 후 확인

```bash
curl https://<your-app>.vercel.app/api/health
# {"ok":true,"db":"up",...}
```

**타임아웃 주의**: Vercel 서버리스 함수는 기본 10초, Hobby 플랜 최대 60초입니다.
PDF 파싱·LLM 생성 라우트에는 `export const maxDuration = 60;` 을 넣어 두었습니다(태스크에서 확인).
60초를 넘기면 Phase 4.3의 비동기 전환을 적용하세요.

---

## 7. 프로젝트 구조

```
council-brief/
├── CLAUDE.md              # Claude Code 하네스 (반드시 먼저 읽기)
├── AGENTS.md              # 다른 에이전트용 진입점
├── README.md
├── .claude/
│   ├── settings.json
│   └── commands/
│       ├── next-task.md
│       └── verify.md
├── db/
│   └── schema.sql
├── docs/
│   ├── PRD.md
│   └── TASKS.md
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css
│   │   └── api/health/route.ts
│   └── lib/
│       ├── db.ts
│       └── claude.ts
├── .env.example
├── .gitignore
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
└── tsconfig.json
```

---

## 8. 기술 스택과 버전

| 패키지 | 버전 | 비고 |
| --- | --- | --- |
| next | 16.4.x | App Router, Turbopack 기본 |
| react / react-dom | 19.3.x | |
| typescript | 5.9.x | `strict: true` |
| tailwindcss | 4.3.x | `@theme` 기반, `tailwind.config.js` 없음 |
| @anthropic-ai/sdk | 1.16.x | API 버전 `2026-10-21` |
| pg | 8.23.x | node-postgres |
| unpdf | 2.2.x | 서버리스 PDF 텍스트 추출 |
| zod | 4.6.x | LLM JSON·입력 검증 |
| lucide-react | 1.86.x | 아이콘 |

> **Anthropic SDK v1 주의**: `temperature`, `top_p`, `top_k`는 이제 보낼 수 없습니다(400 오류).
> 출력 일관성은 프롬프트 + zod 스키마 검증으로 확보합니다. 기본 모델은 `claude-sonnet-5-5`입니다.

---

## 9. 문제 해결

| 증상 | 원인 / 해결 |
| --- | --- |
| `DATABASE_URL이 설정되지 않았습니다` | `.env.local` 파일명 확인. Next.js는 `.env.local`을 자동 로드합니다. |
| `/api/health`가 503 | DB 방화벽/SSL. Supabase는 `?sslmode=require`, Neon은 풀러 엔드포인트 사용 |
| `type "vector" does not exist` | pgvector 확장 미설치. 대시보드에서 확장 활성화 후 `db/schema.sql` 재실행 |
| `permission denied to create extension "vector"` | 관리자 권한 필요. Supabase는 SQL 편집기에서 `create extension vector;` 실행 |
| 로컬에서 `ECONNREFUSED 127.0.0.1:5432` | 로컬 DB 미실행. `docker compose up -d` 또는 로컬 Postgres 시작 |
| 빌드는 되는데 화면이 비어 있음 | 서버 컴포넌트에서 클라이언트 전용 API 사용 여부 확인 |
| `Module not found: Can't resolve 'fs'` | 서버 전용 코드를 클라이언트 컴포넌트에서 import. `server-only` 확인 |
| PDF 텍스트가 0자 | 스캔(이미지) PDF. OCR은 v2 범위 — 안내 메시지로 처리 |

---

## 10. 다음 단계

1. `docs/TASKS.md` 0.1부터 순서대로 (`/next-task`)
2. 실제 예산서 1건으로 Phase 1~2 파이프라인 검증
3. 모바일에서 3분 열람 테스트 → 문구·카드 순서 조정
4. Vercel 배포 후 실사용 1건 측정 (60초 목표)

제품 범위를 바꾸려면 **코드보다 `docs/PRD.md`를 먼저** 고치세요. 그래야 이후 작업이 같은 기준을 따릅니다.
