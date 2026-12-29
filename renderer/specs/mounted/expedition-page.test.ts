// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The real Expedition settings page, which boot.ts replaces for the other tests.
import {
  EXPEDITION_ID,
  boot,
  defaultStored,
  flush,
  lastSaved,
  saves,
  unmountApp,
} from "./boot";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openWidgetSettings } from "@/web/overlay/open-widget-settings";
import type { ExpeditionWidget } from "@/web/overlay/interfaces";
import { defaultRegion } from "@/web/expedition-check/region";
import type { RunePresets } from "@/web/expedition-check/rune-presets";

vi.doUnmock("@/web/expedition-check/settings-expedition.vue");

const load = (name: string) =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, "../../public/data/expedition", name),
      "utf8",
    ),
  );
const ratings = load("rune-ratings.json");
const files = {
  "rune-ratings.json": ratings,
  "rune-texts.json": load("rune-texts.json"),
};

afterEach(() => {
  unmountApp();
  vi.restoreAllMocks();
});

// Texts show as their keys.
const k = (key: string) => `expedition_check.${key}`;
const page = () => document.getElementById("widget-2")!;
const all = <T extends Element = HTMLElement>(selector: string) => [
  ...page().querySelectorAll<T>(selector),
];
const button = (label: string) =>
  all<HTMLButtonElement>("button").find(
    (el) => el.textContent!.trim() === label,
  );
/** A card of a picker, by its label. */
const card = (label: string) =>
  all('[role="radio"]').find(
    (el) => el.querySelector("div > span")!.textContent!.trim() === k(label),
  )!;
const checked = (label: string) => card(label).getAttribute("aria-checked");
const examples = (label: string) =>
  card(label).querySelectorAll(".widget-default-style").length;
/** The look of a rune's name on a card: the classes around its text. */
const look = (label: string, rune: string) =>
  [...card(label).querySelectorAll(".widget-default-style span")].find(
    (el) => el.children.length === 0 && el.textContent === rune,
  )!.parentElement!.className;
const menu = () => all<HTMLSelectElement>("select")[0];

async function press(el: HTMLElement) {
  el.click();
  await flush();
}

async function choose(position: number) {
  menu().selectedIndex = position;
  menu().dispatchEvent(new Event("change"));
  await flush();
}

async function type(el: HTMLInputElement, value: string) {
  el.value = value;
  el.dispatchEvent(new Event("input"));
  await flush();
}

const storm: RunePresets = {
  version: 1,
  active: "Storm",
  presets: [{ name: "Storm", ratings: { opulent: "avoid" } }],
};

async function open(
  opts: {
    expedition?: object;
    runePresets?: RunePresets;
    files?: Record<string, unknown>;
  } = {},
) {
  const app = await boot({
    stored: JSON.stringify({
      ...defaultStored(opts.expedition),
      runePresets: opts.runePresets,
    }),
    files: opts.files ?? files,
  });
  openWidgetSettings(app.wm, EXPEDITION_ID);
  await flush();
  return {
    ...app,
    /** the widget as the settings window holds it, before Save */
    clone: () =>
      app
        .settings()
        .configClone.widgets.find(
          (w) => w.wmId === EXPEDITION_ID,
        ) as ExpeditionWidget,
  };
}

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

it("Edit rune ratings opens the tab and keeps unsaved changes", async () => {
  const app = await open({ expedition: { trackRunes: true } });
  await press(card("names_hidden"));
  await press(button(k("edit_ratings"))!);
  expect(page().textContent).toContain(k("ratings_title"));
  expect(saves()).toEqual([]);

  await press(button(k("name"))!);
  expect(checked("names_hidden")).toBe("true");
  app.settings().save();
  await flush();
  expect(
    lastSaved().widgets.find((w) => w.wmId === EXPEDITION_ID),
  ).toMatchObject({ rewardNames: "hidden" });
});

it("Vue has no complaint about the event that opens the tab", async () => {
  const warn = vi.spyOn(console, "warn");
  await open({ expedition: { trackRunes: true } });
  await press(button(k("edit_ratings"))!);
  await press(button(k("name"))!);
  expect(
    warn.mock.calls.filter((args) => args.join(" ").includes("openPage")),
  ).toEqual([]);
});

it("the preset menu recolours the examples at once; only Save changes the widget", async () => {
  const app = await open({
    expedition: { trackRunes: true },
    runePresets: storm,
  });
  expect(look("runes_all", "opulent")).toMatch(/bg-red-800/);
  await choose(0);
  expect(look("runes_all", "opulent")).not.toMatch(/bg-red-800/);
  expect(app.config().runePresets!.active).toBe("Storm");
  app.settings().save();
  await flush();
  expect(lastSaved().runePresets!.active).toBeNull();
});

it("with tracking off, the examples follow the preset and there is no menu or button", async () => {
  await open({ runePresets: storm });
  expect(look("runes_gilded", "opulent")).toMatch(/bg-red-800/);
  expect(menu()).toBeUndefined();
  expect(button(k("edit_ratings"))).toBeUndefined();

  await press(card("runes_gilded"));
  expect(menu()).toBeDefined();
  expect(button(k("edit_ratings"))).toBeDefined();
});

it("Off has no example", async () => {
  await open();
  expect(["runes_off", "runes_gilded", "runes_all"].map(examples)).toEqual([
    0, 2, 2,
  ]);
});

it("the preset menu works when the ratings file failed", async () => {
  const app = await open({
    expedition: { trackRunes: true },
    runePresets: storm,
    files: {},
  });
  await choose(0);
  expect(app.settings().configClone.runePresets!.active).toBeNull();
});

it("the preset menu is disabled for presets of a newer version", async () => {
  await open({
    expedition: { trackRunes: true },
    runePresets: { ...storm, version: 2 as 1 },
  });
  expect(menu().disabled).toBe(true);
});

it("every setting still writes its field", async () => {
  const app = await open({
    expedition: { trackRunes: true, runeDisplay: "all" },
  });
  const widget = () => app.clone();
  const box = (text: string) =>
    all("button").find((el) => el.textContent!.includes(k(text)))!;
  const numbers = () => all<HTMLInputElement>('input[type="number"]');

  const hotkey = all<HTMLInputElement>("input.font-poe")[0];
  hotkey.dispatchEvent(new KeyboardEvent("keyup", { code: "F9" }));
  await flush();
  expect(widget().hotkey).toBe("F9");

  await press(button(k("reset_region"))!);
  expect(widget().region).toEqual(defaultRegion());
  // x, y, width, height, then the scan interval
  for (const [i, value] of [0.11, 0.12, 0.33, 0.44].entries())
    await type(numbers()[i], String(value));
  expect(widget().region).toEqual({
    x: 0.11,
    y: 0.12,
    width: 0.33,
    height: 0.44,
  });
  await type(numbers()[4], "7");
  expect(widget().pollIntervalMs).toBe(7000);

  await press(card("names_hidden"));
  expect(widget().rewardNames).toBe("hidden");
  await press(card("colors_rank"));
  expect(widget().colorCodeValues).toBe(true);

  const runes = () => [widget().trackRunes, widget().runeDisplay];
  await press(card("runes_gilded"));
  expect(runes()).toEqual([true, "gilded"]);
  await press(card("runes_off"));
  expect(runes()).toEqual([false, "gilded"]);
  await press(card("runes_all"));
  expect(runes()).toEqual([true, "all"]);

  await press(box("continuous_scan"));
  await press(box("show_raw_ocr"));
  expect(saves()).toEqual([]);
  app.settings().save();
  await flush();
  expect(
    lastSaved().widgets.find((w) => w.wmId === EXPEDITION_ID),
  ).toMatchObject({
    hotkey: "F9",
    region: { x: 0.11, y: 0.12, width: 0.33, height: 0.44 },
    pollIntervalMs: 7000,
    rewardNames: "hidden",
    colorCodeValues: true,
    trackRunes: true,
    runeDisplay: "all",
    continuousScan: true,
    showRawOcr: true,
  });
});
