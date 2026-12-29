// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The real Expedition settings page, which boot.ts replaces for the other tests.
import {
  EXPEDITION_ID,
  boot,
  defaultStored,
  emit,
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

it("a rune's tooltip says what the rune does", async () => {
  await open();
  await vi.waitFor(() =>
    expect(
      card("runes_all")
        .querySelector('[title^="opulent"]')!
        .getAttribute("title"),
    ).toContain(files["rune-texts.json"].runes.opulent.normal),
  );
});

it("the example rows still show when the texts can't be loaded", async () => {
  await open({ files: { "rune-ratings.json": ratings } });
  expect(
    card("runes_all")
      .querySelector('[title^="opulent"]')!
      .getAttribute("title"),
  ).toMatch(/^opulent \(great\)\n\nGold frame/);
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

/** The text and the price's colour of each example row on a card. */
const rows = (label: string) =>
  [...card(label).querySelectorAll(".widget-default-style")].map((el) => {
    const price = [...el.querySelectorAll("span")].find((span) =>
      /^[\d.]+ exalted$/.test(span.textContent!.trim()),
    )!;
    return {
      text: el.textContent!.trim(),
      colour: /text-(\w+)-\d+/.exec(price.className)![1],
    };
  });
const colours = (label: string) => rows(label).map((r) => r.colour);

it("the cards show what they choose", async () => {
  await open({
    expedition: {
      trackRunes: true,
      rewardNames: "hidden",
      colorCodeValues: true,
    },
  });
  expect(rows("names_shown")[0].text).toContain("regal orb");
  expect(rows("names_hidden")[0].text).not.toContain("regal orb");
  expect(colours("colors_rank")).toEqual(["green", "yellow", "red"]);
  expect(colours("colors_plain")).toEqual(["gray", "gray", "gray"]);
  expect(rows("runes_gilded")[0].text).toContain("opulent");
  expect(rows("runes_gilded")[0].text).not.toContain("arcane");
  expect(rows("runes_all")[0].text).toContain("arcane");
  expect(card("runes_gilded").textContent).toContain(k("runes_gilded_sub"));
  expect(card("runes_all").textContent).toContain(k("runes_all_sub"));

  // The other cards follow the names and colours chosen.
  expect(colours("names_shown")).toEqual(["green"]);
  expect(colours("runes_all")).toEqual(["red", "green"]);
  expect(rows("runes_all")[0].text).not.toContain("witchcraft");
  await press(card("colors_plain"));
  await press(card("names_shown"));
  expect(colours("names_shown")).toEqual(["gray"]);
  expect(colours("runes_all")).toEqual(["gray", "gray"]);
  expect(rows("runes_all")[0].text).toContain("witchcraft");
});

it("the green box shows while the page does, and goes with it", async () => {
  await open({ expedition: { trackRunes: true } });
  const box = () => document.body.textContent!.includes(k("fit_label"));
  expect(page().textContent).toContain(k("ocr_status_unknown"));
  // Not while the game has the focus.
  expect(box()).toBe(false);
  emit("MAIN->OVERLAY::focus-change", {
    game: false,
    overlay: true,
    usingHotkey: false,
  });
  await flush();
  expect(box()).toBe(true);
  await press(button(k("edit_ratings"))!);
  expect(box()).toBe(false);
  await press(button(k("name"))!);
  expect(box()).toBe(true);
});

it("Edit rune ratings hands the keyboard focus to the tab", async () => {
  await open({ expedition: { trackRunes: true } });
  button(k("edit_ratings"))!.focus();
  await press(button(k("edit_ratings"))!);
  expect(document.activeElement!.textContent!.trim()).toBe(k("ratings_title"));

  // From the menu the focus is already somewhere sensible.
  await press(button(k("name"))!);
  const entry = button(k("ratings_name"))!;
  entry.focus();
  await press(entry);
  expect(document.activeElement).toBe(entry);
});

it("the preset menu is named by the text beside it", async () => {
  await open({ expedition: { trackRunes: true } });
  expect(menu().hasAttribute("aria-label")).toBe(false);
  expect(menu().closest("label")!.textContent).toContain(k("rune_preset"));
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
  expect(page().textContent).toContain(k("ratings_locked"));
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
  await press(card("names_shown"));
  expect(widget().rewardNames).toBe("shown");
  await press(card("names_hidden"));
  await press(card("colors_plain"));
  expect(widget().colorCodeValues).toBe(false);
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
