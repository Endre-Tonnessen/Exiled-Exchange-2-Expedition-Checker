import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import { makeIndexFilesPlugin } from "./src/assets/vite-plugin-make-indexes.ts";

export default defineConfig({
  plugins: [tsconfigPaths(), makeIndexFilesPlugin()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          exclude: ["specs/mounted/**", "**/node_modules/**"],
        },
      },
      "./vitest.mounted.config.ts",
    ],
    includeSource: ["src/**/*.{js,ts}"],
    globals: true,
    setupFiles: ["./specs/vitest.setup.ts"],
    coverage: {
      exclude: ["*.vue"],
    },
  },
  define: {
    "import.meta.vitest": "undefined",
  },
  resolve: {
    alias: {
      "@/assets/data/en": "./src/parser/en",
    },
  },
});
