import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // 사용자에게 보이는 문구는 한국어라 따옴표/아포스트로피 이스케이프 규칙은 끈다.
      "react/no-unescaped-entities": "off",
    },
  },
  // eslint-config-next 기본 ignore에 프로젝트 산출물을 추가로 지정
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "node_modules/**",
  ]),
]);

export default eslintConfig;
