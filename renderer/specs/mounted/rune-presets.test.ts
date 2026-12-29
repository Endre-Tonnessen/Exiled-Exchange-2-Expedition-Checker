// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Rune presets in the real Expedition widget: the selected one colours the runes, and nothing
// about them may reach the prices, the settings file or the work done while tracking is off.
import {
  SETTINGS_ID,
  boot,
  defaultStored,
  echoLastSave,
  flush,
  lastSaved,
  runesReply,
  saves,
  scanReply,
  sent,
  unmountApp,
} from "./boot";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { RunePresets } from "@/web/expedition-check/rune-presets";
import type { ExpeditionWidget } from "@/web/overlay/widgets";

const resolved = vi.hoisted(() => ({ count: 0 }));
vi.mock("@/web/expedition-check/rune-presets", async (original) => {
  const real =
    await original<typeof import("@/web/expedition-check/rune-presets")>();
  return {
    ...real,
    resolvePreset: (...args: Parameters<typeof real.resolvePreset>) => {
      resolved.count++;
      return real.resolvePreset(...args);
    },
  };
});

const load = (name: string) =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, "../../public/data/expedition", name),
      "utf8",
    ),
  );
const recipes = { "rune-combinations.json": load("rune-combinations.json") };
const shipped = { ...recipes, "rune-ratings.json": load("rune-ratings.json") };

// Two real rewards. Their recipes, 6 and 3 runes long:
//   time ward arcane wisdom sky oath, and adaptive tidal bloodletting.
const PANEL = ["1x Hedgewitch Assandra's Rune of Wisdom", "1x Chaos Orb"];
const prices = [
  { name: "Hedgewitch Assandra's Rune of Wisdom", primaryValue: 7 },
  { name: "Chaos Orb", primaryValue: 2 },
];

const preset = (ratings: Record<string, string>): RunePresets => ({
  version: 1,
  active: "Storm",
  presets: [{ name: "Storm", ratings }],
});

async function scan(
  runePresets?: unknown,
  opts: { files?: Record<string, unknown>; trackRunes?: boolean } = {},
) {
  const config = defaultStored({
    trackRunes: opts.trackRunes ?? true,
    colorCodeValues: true,
  });
  const app = await boot({
    stored: JSON.stringify({ ...config, runePresets }),
    files: opts.files ?? shipped,
    prices,
  });
  await flush();
  scanReply(PANEL);
  runesReply([true, false, true, false, false, true], [6, 3]);
  await flush();
  return app;
}

/** A rune as shown: its own classes, those of the box around it, and the text of both. */
function shown(id: string) {
  const name = [...document.querySelectorAll("#widget-7 span")].find(
    (el) => el.children.length === 0 && el.textContent === id,
  );
  if (!name) return null;
  const box = name.parentElement!;
  const mark = name.nextElementSibling?.className ?? "";
  return {
    look: `${box.className} ${name.className}`,
    text: box.textContent,
    mark,
  };
}

/** Every price on screen with its colour. */
const shownPrices = () =>
  [...document.querySelectorAll("#widget-7 .text-lg")].map((el) => [
    el.textContent,
    el.className,
  ]);

const fetched = () =>
  vi
    .mocked(fetch)
    .mock.calls.map(([url]) => String(url).split("/").at(-1))
    .sort();

afterEach(unmountApp);

describe("the selected preset colours the runes in the widget", () => {
  it("Default: Oath outlined with a mark, Bloodletting orange", async () => {
    await scan();
    expect(shown("oath")).toMatchObject({ text: "oath!" });
    expect(shown("oath")!.look).toMatch(/border-red-600.*text-green-400/);
    expect(shown("bloodletting")!.look).toMatch(/text-orange-400/);
    expect(shown("time")!.look).toMatch(/text-green-400/);
  });

  it("a preset: its Avoid is filled red, and a rune it doesn't list is Neutral", async () => {
    await scan(preset({ oath: "avoid", bloodletting: "great" }));
    expect(shown("oath")).toMatchObject({ text: "oath!" });
    expect(shown("oath")!.look).toMatch(/bg-red-800/);
    expect(shown("oath")!.mark).toMatch(/text-white/); // red on red can't be read
    expect(shown("bloodletting")!.look).toMatch(/bg-green-800/);
    expect(shown("time")!.look).toMatch(/text-gray-200/);
  });

  it("a rune that doesn't stay is grey, whatever its group", async () => {
    await scan(preset({ ward: "avoid" }));
    expect(shown("ward")).toEqual({
      look: expect.stringContaining("text-gray-500"),
      text: "ward",
      mark: "",
    });
  });

  it("pointing at a rune says what it does; the texts are fetched once for all names", async () => {
    const texts = load("rune-texts.json");
    await scan(undefined, { files: { ...shipped, "rune-texts.json": texts } });
    const oath = document.querySelector('#widget-7 [title^="oath"]')!;
    expect(oath.getAttribute("title")).toContain(texts.runes.oath.normal);
    expect(fetched().filter((name) => name === "rune-texts.json")).toHaveLength(
      1,
    );
  });

  it("works when the shipped ratings fail to load", async () => {
    await scan(preset({ oath: "avoid" }), { files: recipes });
    expect(shown("oath")!.look).toMatch(/bg-red-800/);
  });

  it("a rune renamed in an update keeps its choice", async () => {
    const files = {
      ...shipped,
      "rune-ratings.json": {
        ...shipped["rune-ratings.json"],
        renamed: { vow: "oath" },
      },
    };
    await scan(preset({ vow: "avoid" }), { files });
    expect(shown("oath")!.look).toMatch(/bg-red-800/);
  });

  it("Save applies another preset to the rows on screen, without a new scan", async () => {
    const app = await scan(preset({ oath: "avoid" }));
    app.wm.show(SETTINGS_ID);
    await flush();
    sent.length = 0;
    app.settings().configClone.runePresets!.active = null;
    await flush();
    expect(shown("oath")!.look).toMatch(/bg-red-800/); // not before Save
    app.settings().save();
    await flush();
    echoLastSave();
    await flush();
    expect(shown("oath")!.look).toMatch(/border-red-600/);
  });
});

describe("prices", () => {
  it("are the same with every preset, with damaged ones, and with tracking off", async () => {
    await scan();
    const expected = shownPrices();
    expect(expected.map(([text]) => text)).toEqual(["7 div", "2 div"]);
    expect(expected[0][1]).not.toBe(expected[1][1]);
    for (const value of [
      preset({ oath: "avoid", time: "great" }),
      preset({}),
      { version: 9, presets: 3 },
      "damaged",
      { version: 1, active: "Storm", presets: [null, { name: "Storm" }] },
    ]) {
      await scan(value);
      expect(shownPrices()).toEqual(expected);
    }
    await scan(preset({ oath: "avoid" }), { trackRunes: false });
    expect(shownPrices()).toEqual(expected);
    await scan(preset({ oath: "avoid" }), { files: recipes });
    expect(shownPrices()).toEqual(expected);
  });
});

it("with tracking off no rune file is fetched and no rune is shown", async () => {
  await scan(preset({ oath: "avoid" }), { trackRunes: false });
  expect(fetched()).toEqual(["rune-combinations.json"]);
  expect(shown("oath")).toBeNull();
});

it("switched off after it was on, tracking doesn't resolve the presets any more", async () => {
  const app = await scan(preset({ oath: "avoid" }));
  expect(resolved.count).toBeGreaterThan(0);
  app.wm.show(SETTINGS_ID);
  await flush();
  const clone = app.settings().configClone;
  const widget = clone.widgets.find((w) => w.wmType === "expedition-check");
  (widget as ExpeditionWidget).trackRunes = false;
  app.settings().save();
  await flush();
  resolved.count = 0;
  echoLastSave(); // new presets, as far as the widget can tell
  scanReply(PANEL);
  await flush();
  expect(shownPrices()).toHaveLength(2);
  expect(resolved.count).toBe(0);
});

describe("the settings file", () => {
  // What another version of the app may have written must come back out unchanged.
  it.each([
    [
      "with fields we don't know",
      {
        ...preset({ oath: "avoid", nova: "superb" }),
        future: { a: [1] },
        knownRunes: ["oath"],
      },
    ],
    ["from a newer app", { version: 2, anything: [{ x: 1 }] }],
    ["damaged", { version: 1, active: 4, presets: [null, "x"] }],
  ])("Save keeps presets %s", async (_, runePresets) => {
    const app = await scan(runePresets);
    app.wm.show(SETTINGS_ID);
    await flush();
    sent.length = 0;
    app.settings().configClone.fontSize = 20;
    app.settings().save();
    await flush();
    expect(saves()).toHaveLength(1);
    expect(lastSaved().runePresets).toEqual(runePresets);
  });

  it("gets no presets from someone who never made one", async () => {
    const app = await scan();
    app.wm.show(SETTINGS_ID);
    await flush();
    app.settings().configClone.fontSize = 20;
    app.settings().save();
    await flush();
    expect(lastSaved()).not.toHaveProperty("runePresets");
  });
});
