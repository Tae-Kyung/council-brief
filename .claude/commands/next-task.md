---
description: docs/TASKS.md에서 미완료 태스크 하나를 구현하고, 검증을 통과한 뒤 완료 표시
argument-hint: "[Phase 번호 또는 태스크 ID] (비우면 첫 번째 미완료 태스크)"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash(npx tsc:*), Bash(npm run:*), Bash(npx next:*)
---

# /next-task — 다음 태스크 하나만 구현하기

인자: `$ARGUMENTS`

## 절차

1. `docs/TASKS.md`를 읽습니다.
   - `$ARGUMENTS`가 있으면 해당 Phase(예: `2`) 또는 태스크 ID(예: `1.3`)의 미완료 항목을 고릅니다.
   - 없으면 파일 위에서부터 **가장 처음 나오는 `[ ]` 항목 하나**를 고릅니다.
   - 미완료 항목이 없으면 "모든 태스크가 완료되었습니다"라고 보고하고 멈춥니다.
2. 고른 태스크의 **파일**, **완료 기준(Acceptance Criteria)** 을 소리 내어 요약하고 시작합니다.
   - `CLAUDE.md`의 규칙(특히 RLS, 서버 전용 비밀키, Server Action vs Route Handler)을 다시 확인합니다.
3. 그 태스크에 필요한 파일만 만들거나 고칩니다.
   - 관련 없는 리팩터링, 의존성 추가, 스키마 변경을 하지 않습니다.
   - 새 테이블이 필요하면 `db/migrations/`에 새 SQL 파일을 만들고 `ENABLE ROW LEVEL SECURITY`를 포함합니다.
4. 다음 검증을 순서대로 실행합니다.

   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```

   - 실패하면 원인을 고치고 다시 실행합니다. 검증을 건너뛰고 완료 처리하지 않습니다.
5. 모두 통과하면:
   - `docs/TASKS.md`에서 해당 항목의 `[ ]`를 `[x]`로 바꿉니다.
   - 항목 아래에 `> 완료: {한 줄 요약} ({YYYY-MM-DD})`를 추가합니다.
6. 결과를 다음 형식으로 보고합니다.

   ```
   ✅ {태스크 ID} {제목}
   - 변경 파일: ...
   - 검증: tsc ✅ / lint ✅ / build ✅
   - 다음 태스크: {ID} {제목}
   ```

## 금지

- 여러 태스크를 한 번에 처리하지 않습니다.
- 검증 실패 상태로 체크박스를 켜지 않습니다.
- `docs/PRD.md` 범위를 넘는 기능을 임의로 추가하지 않습니다.
- `.env*` 파일을 읽거나 출력하지 않습니다.
