// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Entry of the dev-only showcase page (renderer/showcase.html), which shows quest tracker
// views on the "showcase" dev scenario for the README images. No config, no Host/IPC: the
// page runs in a plain browser with only the Vite dev server behind it.
// Origin: written for this fork (README revamp plan, Task 2).
import { createApp } from "vue";
import * as I18n from "@/web/i18n";
import ShowcasePanel from "./ShowcasePanel.vue";

(async function () {
  const i18nPlugin = await I18n.init("en");
  createApp(ShowcasePanel).use(i18nPlugin).mount("#app");
})();
