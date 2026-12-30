// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The box beside the rune the mouse points at, in the real Expedition widget. Where it stands
// on the screen can't be tested here: happy-dom has no layout.
import {
  EXPEDITION_ID,
  boot,
  defaultStored,
  emit,
  flush,
  runesReply,
  scanReply,
  unmountApp,
} from "./boot";
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ExpeditionWidget } from "@/web/overlay/widgets";

const load = (name: string) =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, "../../public/data/expedition", name),
      "utf8",
    ),
  );
const texts = load("rune-texts.json");
const files = {
  "rune-combinations.json": load("rune-combinations.json"),
  "rune-ratings.json": load("rune-ratings.json"),
  "rune-texts.json": texts,
};
// time ward arcane wisdom sky oath
const WISDOM = "1x Hedgewitch Assandra's Rune of Wisdom";
// adaptive tidal bloodletting
const CHAOS = "1x Chaos Orb";

const k = (key: string) => `expedition_check.${key}`;
const name = (id: string) =>
  [...document.querySelectorAll("#widget-7 span")].find(
    (el) => el.children.length === 0 && el.textContent === id,
  )!.parentElement!;
/** The boxes on screen. */
const popups = () => [
  ...document.querySelectorAll(".tippy-box [data-rune-popup]"),
];
const popup = () => popups()[0]?.textContent ?? null;

async function mouse(el: Element, event: "mouseenter" | "mouseleave") {
  el.dispatchEvent(new MouseEvent(event));
  await flush();
}

async function overlay(on: boolean) {
  emit("MAIN->OVERLAY::focus-change", {
    game: !on,
    overlay: on,
    usingHotkey: false,
  });
  await flush();
}

async function scan(rewards: string[], gilded: Array<boolean | null>) {
  scanReply(rewards);
  runesReply(gilded as boolean[], [6, 3]);
  await flush();
}

const GILDED = [true, false, true, false, false, true];

async function start(
  opts: { trackRunes?: boolean; files?: Record<string, unknown> } = {},
) {
  const app = await boot({
    stored: JSON.stringify(
      defaultStored({
        trackRunes: opts.trackRunes ?? true,
        runeDisplay: "all",
      }),
    ),
    files: opts.files ?? files,
  });
  await flush();
  await scan([WISDOM, CHAOS], GILDED);
  await overlay(true);
  // the texts answer on their own time
  await new Promise((_resolve) => setTimeout(_resolve));
  await flush();
  /** the widget's own settings, as the app holds them */
  return app
    .config()
    .widgets.find((w) => w.wmId === EXPEDITION_ID) as ExpeditionWidget;
}

afterEach(() => {
  unmountApp();
  expect(document.querySelectorAll(".tippy-box")).toHaveLength(0);
});

it("says what the rune does, its group and what the gold frame means", async () => {
  await start();
  expect(popup()).toBeNull();
  await mouse(name("oath"), "mouseenter");
  expect(popup()).toContain(texts.runes.oath.normal);
  expect(popup()).toContain(texts.runes.oath.power);
  expect(popup()).toContain(`${k("group_risky")} !`);
  expect(popup()).toContain(k("frame_gold"));
  expect(popups()[0].querySelector("img")!.getAttribute("src")).toContain(
    "oath.webp",
  );
  await mouse(name("oath"), "mouseleave");
  expect(popup()).toBeNull();
});

it("there is one box for all names, and no second tooltip", async () => {
  await start();
  await mouse(name("oath"), "mouseenter");
  await mouse(name("oath"), "mouseleave");
  await mouse(name("tidal"), "mouseenter");
  expect(popups()).toHaveLength(1);
  expect(popup()).toContain(texts.runes.tidal.normal);
  expect(popup()).not.toContain(texts.runes.oath.normal);
  expect(document.querySelectorAll("#widget-7 [title]")).toHaveLength(0);
});

it("says nothing of a frame for a plain rune, and says when it wasn't read", async () => {
  await start();
  await mouse(name("ward"), "mouseenter");
  expect(popup()).toContain(texts.runes.ward.normal);
  expect(popup()).not.toMatch(/frame_/);
  await scan([WISDOM, CHAOS], [true, null, true, false, false, true]);
  expect(popup()).toContain(k("frame_unread"));
});

it("follows a new scan under a mouse that stays, and closes when the name is gone", async () => {
  await start();
  await mouse(name("adaptive"), "mouseenter");
  await scan([CHAOS, WISDOM], GILDED);
  await scan([WISDOM], GILDED);
  expect(popup()).toBeNull();

  await mouse(name("time"), "mouseenter");
  await scan([CHAOS], GILDED);
  expect(popup()).toContain(texts.runes.adaptive.normal);
});

it("closes when the mouse goes back to the game, and doesn't return by itself", async () => {
  await start();
  await mouse(name("oath"), "mouseenter");
  await overlay(false);
  expect(popup()).toBeNull();
  await overlay(true);
  expect(popup()).toBeNull();
});

it("closes when the widget is dragged by the name", async () => {
  const widget = await start();
  await mouse(name("oath"), "mouseenter");
  widget.anchor.x += 5;
  await flush();
  expect(popup()).toBeNull();
});

it("goes when tracking is switched off", async () => {
  const widget = await start();
  await mouse(name("oath"), "mouseenter");
  widget.trackRunes = false;
  await flush();
  expect(popup()).toBeNull();
});

it("with tracking off nothing is loaded for it", async () => {
  await start({ trackRunes: false });
  const fetched = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
  expect(fetched.filter((url) => url.includes("rune-texts"))).toEqual([]);
});

it("without the texts there is no box, and the names still show", async () => {
  await start({ files: { ...files, "rune-texts.json": { runes: {} } } });
  await mouse(name("oath"), "mouseenter");
  expect(popup()).toBeNull();
  expect(name("oath").textContent).toBe("oath!");
});
