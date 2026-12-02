import { NextResponse } from "next/server";

import { pingDatabase } from "@/lib/db";

/** DB 연결 상태 확인용 헬스체크. 배포 후 가장 먼저 호출하는 엔드포인트. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = Date.now();

  try {
    const { now } = await pingDatabase();

    return NextResponse.json({
      ok: true,
      db: "up",
      now,
      ms: Date.now() - startedAt,
    });
  } catch (error) {
    // 내부 오류 내용은 로그에만 남기고 응답에는 요약만 담는다.
    console.error("[health] database check failed", error);

    return NextResponse.json(
      {
        ok: false,
        db: "down",
        message: "데이터베이스에 연결하지 못했습니다. DATABASE_URL을 확인하세요.",
      },
      { status: 503 },
    );
  }
}
