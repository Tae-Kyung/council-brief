import "server-only";

import { Pool, type PoolClient, type QueryResultRow } from "pg";

/**
 * Postgres 연결 유틸 (node-postgres).
 *
 * - Supabase / Neon / Vercel Postgres 모두 `DATABASE_URL` 하나로 연결한다.
 * - 서버리스 환경에서는 인스턴스가 재사용되므로 풀을 모듈 전역에 캐시한다.
 *   (개발 중 HMR로 모듈이 다시 평가될 때 연결이 누적되는 것을 막기 위해 globalThis 사용)
 * - 이 파일은 `server-only`이므로 클라이언트 컴포넌트에서 import하면 빌드가 실패한다.
 */

declare global {
  var __councilBriefPool: Pool | undefined;
}

const POOL_MAX = Number(process.env.PG_POOL_MAX ?? 5);

function isLocalConnection(connectionString: string): boolean {
  return /(^|@)(localhost|127\.0\.0\.1|::1)(:|\/)/.test(connectionString);
}

function stripSslMode(url: string): string {
  // pg v8.23+에서 sslmode=require가 verify-full로 처리되어
  // 자체 서명 인증서 연결이 실패하는 문제를 방지한다.
  // SSL 설정은 코드의 ssl 옵션으로 제어한다.
  try {
    const u = new URL(url);
    u.searchParams.delete("sslmode");
    return u.toString();
  } catch {
    return url.replace(/[?&]sslmode=[^&]*/g, "");
  }
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL이 설정되지 않았습니다. .env.local(또는 Vercel 환경변수)을 확인하세요.",
    );
  }

  const isLocal = isLocalConnection(connectionString);

  return new Pool({
    connectionString: isLocal ? connectionString : stripSslMode(connectionString),
    max: POOL_MAX,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
}

export function getPool(): Pool {
  globalThis.__councilBriefPool ??= createPool();
  return globalThis.__councilBriefPool;
}

/** 파라미터 바인딩 전용 쿼리 헬퍼. 문자열 연결로 SQL을 만들지 않는다. */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(text, params as unknown[]);
  return result.rows;
}

/** 단건 조회. 없으면 null. */
export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** 트랜잭션 헬퍼. 콜백이 throw 하면 자동 롤백한다. */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** 헬스체크용: DB가 응답하면 서버 시각을 돌려준다. */
export async function pingDatabase(): Promise<{ now: string }> {
  const row = await queryOne<{ now: string }>("select now()::text as now");
  if (!row) {
    throw new Error("데이터베이스가 빈 응답을 반환했습니다.");
  }
  return row;
}
