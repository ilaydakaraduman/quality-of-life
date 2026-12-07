import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts", "tests/golden/**/*.test.ts", "tests/docs/**/*.test.ts"],
    exclude: ["node_modules", "tests/e2e/**", ".next/**"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/core/**/*.ts"],
      exclude: ["src/core/**/*.test.ts", "src/core/**/__fixtures__/**"],
      reporter: ["text", "html"],
      thresholds: {
        // SPEC §5.10 / §8: ≥ 95 % branch coverage for core/
        "src/core/**": { branches: 95 },
      },
    },
  },
});
