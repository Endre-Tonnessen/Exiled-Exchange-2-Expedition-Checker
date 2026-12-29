// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The real Expedition settings page, which boot.ts replaces for the other tests.
import { boot, defaultStored, flush, unmountApp } from "./boot";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openWidgetSettings } from "@/web/overlay/open-widget-settings";

vi.doUnmock("@/web/expedition-check/settings-expedition.vue");

const ratings = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../public/data/expedition/rune-ratings.json"),
    "utf8",
  ),
);

afterEach(unmountApp);

it("the example rows are rated by the preset selected in the window, before Save", async () => {
  const app = await boot({
    stored: JSON.stringify({
      ...defaultStored(),
      runePresets: {
        version: 1,
        active: "Storm",
        presets: [{ name: "Storm", ratings: { opulent: "avoid" } }],
      },
    }),
    files: { "rune-ratings.json": ratings },
  });
  openWidgetSettings(app.wm, 7);
  await flush();

  // The first example row, whose gold frame is Opulent.
  const opulent = () =>
    [...document.querySelectorAll("#widget-2 .widget-default-style span")].find(
      (el) => el.children.length === 0 && el.textContent === "opulent",
    )!.parentElement!.className;
  expect(opulent()).toMatch(/bg-red-800/);
  app.settings().configClone.runePresets!.active = null;
  await flush();
  expect(opulent()).toBe("");
});
