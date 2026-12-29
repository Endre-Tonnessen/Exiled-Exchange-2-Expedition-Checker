// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Share and Import on the Rune ratings tab, in the real settings window: an import is kept
// only on Save and never changes a preset, pasted text stays text, and the clipboard is
// never read. Texts show as their keys.
import {
  EXPEDITION_ID,
  boot,
  defaultStored,
  flush,
  lastSaved,
  saves,
  sent,
  unmountApp,
} from "./boot";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openWidgetSettings } from "@/web/overlay/open-widget-settings";
import type { RunePresets } from "@/web/expedition-check/rune-presets";
import { parseShare } from "@/web/expedition-check/rune-share";

const load = (path: string) =>
  JSON.parse(
    readFileSync(resolve(__dirname, "../../public/data", path), "utf8"),
  );
const ratings = load("expedition/rune-ratings.json");
const texts = load("expedition/rune-texts.json");
const files = { "rune-ratings.json": ratings, "rune-texts.json": texts };
const ALL: string[] = Object.keys(texts.runes).sort();
const MESSAGES = {
  expedition_check: load("en/app_i18n.json").expedition_check,
};

const DEFAULT: Record<string, string> = Object.fromEntries(
  ratings.runes
    .filter((r: { group: string }) => r.group !== "neutral")
    .map((r: { id: string; group: string }) => [r.id, r.group]),
);

const storm: RunePresets = {
  version: 1,
  active: "Storm",
  presets: [{ name: "Storm", ratings: { tempest: "avoid", fire: "great" } }],
};

const text = (name: string, line = "Great: fire") =>
  `#RateMyRunes v1: ${name}\n${line}`;

const k = (key: string) => `expedition_check.${key}`;
const tab = () => document.getElementById("widget-2")!;
const one = <T extends Element = HTMLElement>(selector: string) =>
  tab().querySelector(selector) as T | null;
const all = (selector: string) => [
  ...tab().querySelectorAll<HTMLElement>(selector),
];
const button = (label: string) =>
  all("button").find((el) => el.textContent!.trim() === label) as
    HTMLButtonElement | undefined;
const area = () => one<HTMLTextAreaElement>("textarea");
const menu = () => one<HTMLSelectElement>("select")!;
const selected = () => menu().options[menu().selectedIndex].textContent!.trim();
const chip = (id: string) => one(`[data-rune="${id}"]`)!;
const row = (group: string) => one(`[data-group="${group}"]`)!;
const runesIn = (group: string) =>
  [...row(group).querySelectorAll("[data-rune]")].map((el) =>
    el.getAttribute("data-rune"),
  );
const shows = (words: string) => tab().textContent!.includes(words);

async function press(label: string) {
  const el = button(label)!;
  el.focus();
  el.click();
  await flush();
}

async function paste(value: string) {
  area()!.value = value;
  area()!.dispatchEvent(new Event("input"));
  await flush();
}

async function importText(value: string, label = k("preset_import")) {
  await press(label);
  await paste(value);
  await press(label);
}

async function choose(index: number) {
  menu().selectedIndex = index;
  menu().dispatchEvent(new Event("change"));
  await flush();
}

type App = Awaited<ReturnType<typeof boot>>;

async function start(
  opts: {
    runePresets?: unknown;
    messages?: Record<string, Record<string, string>>;
  } = {},
) {
  const config = defaultStored({ trackRunes: true });
  const app = await boot({
    stored: JSON.stringify({ ...config, runePresets: opts.runePresets }),
    files,
    messages: opts.messages,
  });
  openWidgetSettings(app.wm, EXPEDITION_ID);
  await flush();
  button(
    opts.messages?.expedition_check.ratings_name ?? k("ratings_name"),
  )!.click();
  await flush();
  // the data files answer on their own time
  await new Promise((_resolve) => setTimeout(_resolve));
  await flush();
  sent.length = 0;
  return app;
}

async function save() {
  await press("Save");
  expect(saves()).toHaveLength(1);
  return lastSaved().runePresets as RunePresets;
}

const inWindow = (app: App) =>
  app.settings().configClone.runePresets as RunePresets;

/** The preset in a shared text. */
function read(value: string) {
  const result = parseShare(value, ALL, {});
  if (!result.ok) throw new Error(result.error);
  return { name: result.name, groups: Object.fromEntries(result.groups) };
}

const clipboard = {
  writeText: vi.fn<(value: string) => Promise<void>>(async () => {}),
  readText: vi.fn(async () => ""),
  read: vi.fn(async () => []),
};
const setClipboard = (value: unknown) =>
  Object.defineProperty(navigator, "clipboard", {
    value,
    configurable: true,
  });

beforeEach(() => {
  vi.clearAllMocks();
  setClipboard(clipboard);
});
afterEach(() => {
  unmountApp();
  delete (navigator as { clipboard?: unknown }).clipboard;
});

describe("Share", () => {
  it("copies Default", async () => {
    await start();
    await press(k("preset_share"));
    expect(clipboard.writeText).toHaveBeenCalledTimes(1);
    expect(read(clipboard.writeText.mock.calls[0][0])).toEqual({
      name: "Default",
      groups: DEFAULT,
    });
    expect(shows(k("share_copied"))).toBe(true);
    expect(area()).toBeNull();
    expect(saves()).toHaveLength(0);
  });

  it("copies the active preset", async () => {
    await start({ runePresets: storm });
    await press(k("preset_share"));
    expect(read(clipboard.writeText.mock.calls[0][0])).toEqual({
      name: "Storm",
      groups: { tempest: "avoid", fire: "great" },
    });
  });

  async function expectShownText() {
    expect(read(area()!.value).name).toBe("Storm");
    expect(area()!.readOnly).toBe(true);
    expect(document.activeElement).toBe(area());
    expect(area()!.selectionStart).toBe(0);
    expect(area()!.selectionEnd).toBe(area()!.value.length);
    expect(shows(k("share_yours"))).toBe(true);
    expect(shows(k("share_copy_hint"))).toBe(true);
    expect(one("select")).toBeNull();
    await press(k("preset_close"));
    expect(area()).toBeNull();
    expect(shows(k("share_copy_hint"))).toBe(false);
  }

  it("shows the text when the clipboard is refused", async () => {
    await start({ runePresets: storm });
    clipboard.writeText.mockRejectedValueOnce(new Error("refused"));
    await press(k("preset_share"));
    await expectShownText();
  });

  it("shows the text when there is no clipboard at all", async () => {
    await start({ runePresets: storm });
    setClipboard(undefined);
    await press(k("preset_share"));
    await expectShownText();
  });
});

describe("Import", () => {
  it("adds the preset and selects it, for Save to keep", async () => {
    const app = await start();
    await press(k("preset_import"));
    expect(document.activeElement).toBe(area());
    expect(area()!.hasAttribute("maxlength")).toBe(false);
    expect(shows(k("share_paste_label"))).toBe(true);
    expect(one("select")).toBeNull();
    await paste(text("Bow", "Great: fire\nAvoid: oath"));
    await press(k("preset_import"));
    expect(area()).toBeNull();
    expect(selected()).toBe("Bow");
    expect(shows(k("share_imported"))).toBe(true);
    expect(runesIn("great")).toEqual(["fire"]);
    expect(runesIn("avoid")).toEqual(["oath"]);
    expect(app.config().runePresets).toBeUndefined();
    expect(saves()).toHaveLength(0);
    const stored = await save();
    expect(stored.active).toBe("Bow");
    expect(stored.presets).toEqual([
      { name: "Bow", ratings: { fire: "great", oath: "avoid" } },
    ]);
  });

  it("a second time is (2), and the first is unchanged", async () => {
    const app = await start({ runePresets: storm });
    await importText(text("Storm"));
    expect(selected()).toBe("Storm (2)");
    expect(inWindow(app).presets).toEqual([
      storm.presets[0],
      { name: "Storm (2)", ratings: { fire: "great" } },
    ]);
  });

  it('a shared Default becomes "Default (2)"', async () => {
    await start();
    await importText(text("Default"));
    expect(selected()).toBe("Default (2)");
  });

  it.each([
    ["hello", "share_not_a_preset"],
    ["#RateMyRunes v2: X\nGreat: fire", "share_newer"],
    ["#RateMyRunes v1: X", "share_empty"],
    ["x".repeat(4001), "share_too_long"],
  ])("an error keeps the box: %#", async (value, key) => {
    const app = await start({ runePresets: storm });
    await importText(value);
    expect(shows(k(key))).toBe(true);
    expect(area()!.value).toBe(value);
    expect(inWindow(app).presets).toEqual(storm.presets);
    await paste("something else");
    expect(shows(k(key))).toBe(false);
  });

  it("names five skipped items and counts the rest", async () => {
    await start({ messages: MESSAGES });
    await importText(
      text("Bow", "Great: fire, a1, a2, a3, a4, a5, a6, a7"),
      "Import",
    );
    expect(shows('Imported "Bow".')).toBe(true);
    expect(shows("Skipped: a1, a2, a3, a4, a5 and 2 more.")).toBe(true);
    await importText(text("Axe", "Great: fire, a1, a2"), "Import");
    expect(shows("Skipped: a1, a2.")).toBe(true);
    await importText(text("Mace"), "Import");
    expect(shows("Skipped")).toBe(false);
  });

  it("markup is only text", async () => {
    await start({ messages: MESSAGES });
    await importText(
      text("<img src=x> {1}", "Great: fire, <b>x</b>"),
      "Import",
    );
    expect(selected()).toBe("<img src=x> {1}");
    expect(shows('Imported "<img src=x> {1}".')).toBe(true);
    expect(shows("Skipped: <b>x</b>.")).toBe(true);
    expect(all("img").filter((img) => !img.closest("[data-box]"))).toEqual(
      all("[data-rune] img"),
    );
    expect(all("b")).toEqual([]);
  });

  it("keeps the box when the player leaves it", async () => {
    await start();
    await press(k("preset_import"));
    await paste("half a preset");
    window.dispatchEvent(new Event("blur"));
    chip("fire").focus();
    await flush();
    expect(area()!.value).toBe("half a preset");
    expect(saves()).toHaveLength(0);
  });

  it.each(["Escape", "Cancel"])("%s closes it", async (how) => {
    const app = await start({ runePresets: storm });
    await press(k("preset_import"));
    await paste(text("Bow"));
    if (how === "Cancel") await press(k("preset_cancel"));
    else {
      area()!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
      await flush();
    }
    expect(area()).toBeNull();
    expect(inWindow(app).presets).toEqual(storm.presets);
    await press(k("preset_import"));
    expect(area()!.value).toBe("");
  });

  it("Cancel in the window drops the import", async () => {
    const app = await start({ runePresets: storm });
    await importText(text("Bow"));
    await press("Cancel");
    expect(saves()).toHaveLength(0);
    expect(app.config().runePresets).toEqual(storm);
  });

  it("Save drops text that was not imported", async () => {
    await start({ runePresets: storm });
    await press(k("preset_import"));
    await paste(text("Bow"));
    expect((await save()).presets).toEqual(storm.presets);
  });

  it("Share and Import are off for a newer version", async () => {
    await start({ runePresets: { version: 2 } });
    expect(button(k("preset_share"))!.disabled).toBe(true);
    expect(button(k("preset_import"))!.disabled).toBe(true);
  });

  it("the message goes with another preset, and with the row's buttons", async () => {
    await start({ runePresets: storm });
    await importText(text("Bow"));
    expect(shows(k("share_imported"))).toBe(true);
    await choose(1);
    expect(shows(k("share_imported"))).toBe(false);
    await press(k("preset_share"));
    expect(shows(k("share_copied"))).toBe(true);
    await press(k("preset_delete"));
    await press(k("preset_no"));
    expect(shows(k("share_copied"))).toBe(false);
  });
});

it("never reads the clipboard", async () => {
  await start();
  await press(k("preset_share"));
  await importText(text("Bow"));
  clipboard.writeText.mockRejectedValueOnce(new Error("refused"));
  await press(k("preset_share"));
  await press(k("preset_close"));
  expect(clipboard.readText).not.toHaveBeenCalled();
  expect(clipboard.read).not.toHaveBeenCalled();
});
