// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Tests that mount the app's real components. A project of its own because it needs the Vue
// plugin and the real Config.ts, which specs/vitest.setup.ts mocks for every other test.
// vitest.config.ts lists it, so a plain `vitest run` includes it.
import vue from "@vitejs/plugin-vue";
import tsconfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    tsconfigPaths(),
    // Without this the example pictures (/images/...) are imported as modules and fail.
    vue({ template: { transformAssetUrls: { tags: {} } } }),
  ],
  test: {
    name: "mounted",
    environment: "happy-dom",
    include: ["specs/mounted/**/*.test.ts"],
  },
});
