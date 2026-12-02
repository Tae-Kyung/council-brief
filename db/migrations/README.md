# db/migrations

초기 스키마는 `db/schema.sql`이 기준(baseline)입니다.

- 이미 운영 중인 DB에 변경을 가할 때는 이 폴더에 `NNNN_설명.sql` 형식으로 새 파일을 추가합니다.
  예: `0002_add_usage_logs.sql`
- 새 테이블을 만들면 **같은 파일에서 `ENABLE ROW LEVEL SECURITY`까지** 실행해야 합니다.
- 마이그레이션은 위에서 아래로 한 번씩 적용하며, 적용 후 `db/schema.sql`에도 같은 내용을 반영해
  신규 환경 세팅과 운영 DB 상태가 어긋나지 않게 유지합니다.
