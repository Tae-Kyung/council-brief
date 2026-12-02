import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,

  // Docker 배포 시 .next/standalone에 최소 서버를 생성한다.
  output: "standalone",

  // `pg`는 네이티브에 가까운 CommonJS 드라이버이므로 번들링하지 않고
  // Node 런타임에서 require 하도록 외부 패키지로 둔다.
  serverExternalPackages: ["pg"],

  // Vercel 배포 시 서버 함수 타임아웃은 각 Route Handler의
  // `export const maxDuration = 60;` 으로 제어한다. (CLAUDE.md 6장)
};

export default nextConfig;
