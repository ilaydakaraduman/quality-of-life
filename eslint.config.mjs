import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // core/ must stay pure and deterministic (CLAUDE.md hard rule 1, SPEC §5):
  // no app/server/client code, no framework, DB, AI, network, filesystem,
  // randomness, or clock.
  {
    files: ["src/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(@/|[.]{1,2}/)(.*/)?(app|server|client|generated)(/|$)",
              message: "core/ must not import from app/, server/, client/, or generated code.",
            },
            {
              regex: "^(next|react|react-dom)(/|$)",
              message: "core/ is framework-free.",
            },
            {
              regex: "^@prisma/|^@anthropic-ai/|^(axios|undici|node-fetch)(/|$)",
              message: "core/ must not use the database, AI SDKs, or network libraries.",
            },
            {
              regex: "^node:|^(fs|http|https|net|child_process|os|crypto|worker_threads)(/|$)",
              message: "core/ must not use Node I/O, crypto randomness, or system APIs.",
            },
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "No network access in core/." },
        { name: "XMLHttpRequest", message: "No network access in core/." },
        { name: "WebSocket", message: "No network access in core/." },
        { name: "process", message: "No environment or process access in core/." },
      ],
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "No randomness in core/." },
        { object: "Date", property: "now", message: "No clock access in core/." },
        { object: "performance", property: "now", message: "No clock access in core/." },
        { object: "crypto", property: "randomUUID", message: "No randomness in core/." },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "NewExpression[callee.name='Date']",
          message: "No clock access in core/ (pass dates in as arguments).",
        },
        {
          selector: "CallExpression[callee.name='Date']",
          message: "No clock access in core/.",
        },
      ],
    },
  },

  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated / tool output
    "src/generated/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
