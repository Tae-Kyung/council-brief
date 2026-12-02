---
description: 타입 검사·린트·프로덕션 빌드를 순서대로 실행해 배포 가능 상태를 점검
argument-hint: "[--fix] (선택: 린트 자동 수정 시도)"
allowed-tools: Read, Bash(npx tsc:*), Bash(npm run:*), Bash(npx next:*), Bash(npx eslint:*)
---

# /verify — 배포 가능 상태 점검

인자: `$ARGUMENTS`

## 절차

아래를 **순서대로** 실행하고, 각 단계의 결과를 표로 정리합니다.
앞 단계가 실패하면 뒤 단계는 원인 파악을 위해 계속 실행하되, 실패 원인을 먼저 보고합니다.

| 단계 | 명령 | 통과 기준 |
| --- | --- | --- |
| 1. 타입 | `npx tsc --noEmit` | 오류 0건 |
| 2. 린트 | `npm run lint` (`$ARGUMENTS`에 `--fix`가 있으면 `npm run lint -- --fix` 먼저) | error 0건 (warning은 보고) |
| 3. 빌드 | `npm run build` | "Compiled successfully" + 라우트 목록 출력 |

## 추가 점검 (빌드 성공 시)

1. `git status --short`로 의도하지 않은 파일 변경이 없는지 확인합니다.
2. 아래 보안 체크리스트를 코드에서 확인하고 결과를 보고합니다.
   - [ ] 새 테이블에 `ENABLE ROW LEVEL SECURITY`가 있는가
   - [ ] `NEXT_PUBLIC_` 환경변수에 비밀값이 없는가
   - [ ] `src/lib/db.ts`, `src/lib/claude.ts`가 `server-only`로 보호되는가
   - [ ] 업로드 라우트에 크기(20MB)·MIME·매직바이트 검증이 있는가
   - [ ] SQL이 모두 파라미터 바인딩인가
3. `ANTHROPIC_API_KEY`·`DATABASE_URL` 값이 로그나 응답에 노출되지 않는지 확인합니다(값 자체는 출력하지 않습니다).

## 보고 형식

```
🔍 /verify 결과
1) tsc      ✅ | ❌ (오류 N건)
2) lint     ✅ | ❌ (error N / warning M)
3) build    ✅ | ❌
보안 체크   ✅ 5/5 | ⚠️ 항목: ...
다음 할 일  ...
```

실패가 있으면 **파일:라인**과 함께 최소 수정안을 제시하고, 수정 후 다시 `/verify`를 실행합니다.
