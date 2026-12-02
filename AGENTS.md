# AGENTS.md

이 저장소의 에이전트 작업 규칙은 **`CLAUDE.md`** 에 있습니다. 먼저 그 파일을 읽으세요.

- 프로젝트 개요·기술 스택·코딩 컨벤션: `CLAUDE.md`
- 제품 요구사항: `docs/PRD.md`
- 작업 큐(다음에 할 일): `docs/TASKS.md`

## 최소 규칙 요약

1. `docs/TASKS.md`의 미완료 태스크를 **하나씩** 처리하고, 완료 시 체크박스를 `[x]`로 바꿉니다.
2. 완료 전 `npx tsc --noEmit`, `npm run lint`, `npm run build`를 모두 통과시킵니다.
3. 새 테이블에는 반드시 RLS를 켭니다. 비밀키(`DATABASE_URL`, `ANTHROPIC_API_KEY`)는 서버에서만 사용합니다.
4. Next.js 16 기준입니다: `next lint` 없음, `params`/`searchParams`/`cookies()`는 `await`.
5. Anthropic SDK v1(API `2026-10-21`)에서는 `temperature`/`top_p`/`top_k`를 보내지 않습니다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
