import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: {
    printWidth: 100,
    sortImports: {},
    ignorePatterns: [
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/artifacts/**",
      "**/playwright-report/**",
      "**/test-results/**",
      "pnpm-lock.yaml",
    ],
  },
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import", "vitest"],
    categories: { correctness: "error" },
    ignorePatterns: [
      "**/dist/**",
      "**/build/**",
      "**/artifacts/**",
      "**/coverage/**",
      "**/playwright-report/**",
      "**/test-results/**",
    ],
    overrides: [
      {
        // Generated cases and discriminated save variants need different assertions per outcome.
        files: [
          "apps/web/test/persistence.test.ts",
          "packages/audio/test/audio.test.ts",
          "packages/scene/test/character-detail.test.ts",
          "packages/scene/test/neighborhood-mobility.test.ts",
          "packages/scene/test/neighborhood.test.ts",
          "packages/scene/test/residential-layout.test.ts",
          "packages/scene/test/vehicle-identity.test.ts",
          "packages/simulation/test/advertising.test.ts",
          "packages/simulation/test/occurrences.test.ts",
          "packages/simulation/test/v4-resolution.test.ts",
        ],
        rules: { "vitest/no-conditional-expect": "off" },
      },
      {
        files: ["e2e/**/*.ts"],
        rules: {
          "no-restricted-properties": [
            "error",
            ...["only", "skip", "fixme", "fail"].map((property) => ({
              object: "test",
              property,
              message: "Keep browser certification unconditional.",
            })),
          ],
        },
      },
      {
        files: ["packages/simulation/src/**/*.ts"],
        rules: {
          "no-restricted-globals": [
            "error",
            "window",
            "document",
            "navigator",
            "localStorage",
            "sessionStorage",
            "indexedDB",
            "fetch",
            "XMLHttpRequest",
            "WebSocket",
            "AudioContext",
            "requestAnimationFrame",
            "setTimeout",
            "setInterval",
            "performance",
            "crypto",
          ],
          "no-restricted-properties": [
            "error",
            { object: "Math", property: "random", message: "Use the seeded simulation RNG." },
            { object: "Date", property: "now", message: "Pass time explicitly." },
          ],
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                "lit",
                "lit/**",
                "three",
                "three/**",
                "@lemonade/ui",
                "@lemonade/ui/**",
                "@lemonade/audio",
                "@lemonade/audio/**",
                "@lemonade/scene",
                "@lemonade/scene/**",
                "@lemonade/scene-babylon",
                "@lemonade/scene-babylon/**",
                "@ui-sdk/**",
                "@tauri-apps/**",
                "node:*",
              ],
            },
          ],
        },
      },
    ],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "typescript/no-explicit-any": "error",
      "typescript/no-misused-promises": "error",
      "typescript/switch-exhaustiveness-check": "error",
      "vitest/no-focused-tests": "error",
      "vitest/no-disabled-tests": "error",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    options: { typeAware: true, typeCheck: true },
  },
});
