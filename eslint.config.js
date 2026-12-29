import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["www/", "android/", "test-results/", "playwright-report/"] },
  js.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", args: "after-used" }],
      "no-var": "error",
      "object-shorthand": "error",
      "prefer-const": ["error", { destructuring: "all" }],
      "prefer-template": "error",
    },
  },
  {
    files: ["src/**/*.js"],
    ignores: ["src/sw.js"],
    languageOptions: {
      globals: { ...globals.browser, __SCREEN_STYLES__: "readonly", __VERSION__: "readonly" },
    },
  },
  {
    files: ["src/sw.js"],
    languageOptions: { globals: { ...globals.serviceworker, __BUILD__: "readonly", __FILES__: "readonly" } },
  },
  { files: ["tools/**", "*.js"], languageOptions: { globals: globals.node } },
  /* اختبار المتصفح يمرّر دوال تعمل داخل الصفحة، ففيه متغيرات الاثنين */
  { files: ["tests/**"], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
