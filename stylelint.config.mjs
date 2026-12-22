export default {
  extends: ["stylelint-config-standard"],
  ignoreFiles: [
    "**/dist/**",
    "**/build/**",
    "**/node_modules/**",
    "**/coverage/**",
    "**/artifacts/**",
    "**/playwright-report/**",
    "**/test-results/**",
  ],
  overrides: [{ files: ["**/*.html"], customSyntax: "postcss-html" }],
};
