import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Every visible text goes through messages/*.json.
    files: ["src/**/*.tsx"],
    rules: { "react/jsx-no-literals": ["error", { allowedStrings: ["WasteNot"] }] },
  },
  globalIgnores([".next/**", "next-env.d.ts", "src/generated/**"]),
]);
