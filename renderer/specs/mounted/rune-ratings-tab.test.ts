// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The Rune ratings tab in the real settings window: every edit reaches Save and only Save,
// and what can't be loaded or read can't be edited. Texts show as their keys.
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
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openWidgetSettings } from "@/web/overlay/open-widget-settings";
import type { RunePresets } from "@/web/expedition-check/rune-presets";

const load = (name: string) =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, "../../public/data/expedition", name),
      "utf8",
    ),
  );
const ratings = load("rune-ratings.json");
const texts = load("rune-texts.json");
const files = { "rune-ratings.json": ratings, "rune-texts.json": texts };
/** Only the texts that name something; the rest show as their keys. */
const NAMING = {
  expedition_check: Object.fromEntries(
    Object.entries<string>(
      JSON.parse(
        readFileSync(
          resolve(__dirname, "../../public/data/en/app_i18n.json"),
          "utf8",
        ),
      ).expedition_check,
    ).filter(([, text]) => text.includes("{0}")),
  ),
};
const ALL: string[] = Object.keys(texts.runes).sort();

const DEFAULT: Record<string, string> = Object.fromEntries(
  ratings.runes
    .filter((r: { group: string }) => r.group !== "neutral")
    .map((r: { id: string; group: string }) => [r.id, r.group]),
);

const storm = (more: object = {}): RunePresets => ({
  version: 1,
  active: "Storm",
  presets: [{ name: "Storm", ratings: { tempest: "avoid" } }],
  ...more,
});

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
const chip = (id: string) => one(`[data-rune="${id}"]`)!;
const row = (group: string) => one(`[data-group="${group}"]`)!;
const runesIn = (group: string) =>
  [...row(group).querySelectorAll("[data-rune]")].map((el) =>
    el.getAttribute("data-rune"),
  );
const groupOf = (id: string) =>
  chip(id).closest("[data-group]")!.getAttribute("data-group");
const tagged = () =>
  all("[data-rune]")
    .filter((el) => el.textContent!.includes(k("ratings_new")))
    .map((el) => el.getAttribute("data-rune"));
const box = () => one("[data-box]")!;
const input = () => one<HTMLInputElement>("input");
const menu = () => one<HTMLSelectElement>("select")!;
const selected = () => menu().options[menu().selectedIndex].textContent!.trim();
const options = () => [...menu().options].map((o) => o.textContent!.trim());

/** As a real click does: the button takes the focus first. */
async function press(label: string) {
  const el = button(label)!;
  el.focus();
  el.click();
  await flush();
}

async function choose(index: number) {
  menu().selectedIndex = index;
  menu().dispatchEvent(new Event("change"));
  await flush();
}

async function type(name: string) {
  input()!.value = name;
  input()!.dispatchEvent(new Event("input"));
  await flush();
}

async function key(el: Element, pressed: string) {
  el.dispatchEvent(
    new KeyboardEvent("keydown", { key: pressed, bubbles: true }),
  );
  await flush();
}

function mouse(el: Element, name: string, x = 0, buttons = 1) {
  el.dispatchEvent(
    new MouseEvent(name, { bubbles: true, clientX: x, buttons, button: 0 }),
  );
}

async function drag(id: string, to: Element) {
  mouse(chip(id), "mousedown");
  mouse(to, "mousemove", 40);
  mouse(to, "mouseup", 40, 0);
  await flush();
}

type App = Awaited<ReturnType<typeof boot>>;

async function open(app: App) {
  openWidgetSettings(app.wm, EXPEDITION_ID);
  await flush();
  button(k("ratings_name"))!.click();
  await flush();
  // the data files answer on their own time
  await new Promise((_resolve) => setTimeout(_resolve));
  await flush();
}

async function start(
  opts: {
    runePresets?: unknown;
    files?: Record<string, unknown>;
    trackRunes?: boolean;
    messages?: Record<string, Record<string, string>>;
  } = {},
) {
  const config = defaultStored({ trackRunes: opts.trackRunes ?? true });
  const app = await boot({
    stored: JSON.stringify({ ...config, runePresets: opts.runePresets }),
    files: opts.files ?? files,
    messages: opts.messages,
  });
  await open(app);
  sent.length = 0;
  return app;
}

async function save(app: App) {
  app.settings().save();
  await flush();
  expect(saves()).toHaveLength(1);
  return lastSaved().runePresets as RunePresets | undefined;
}

async function cancel(app: App) {
  app.settings().cancel();
  await flush();
}

const inWindow = (app: App) =>
  app.settings().configClone.runePresets as RunePresets;

afterEach(unmountApp);

describe("the tab", () => {
  it.each([true, false])(
    "is second in the menu, tracking %s",
    async (trackRunes) => {
      await start({ trackRunes });
      const menuTexts = [...tab().querySelectorAll("button")].map((el) =>
        el.textContent!.trim(),
      );
      expect(
        menuTexts.slice(
          menuTexts.indexOf("stub"),
          menuTexts.indexOf("stub") + 2,
        ),
      ).toEqual(["stub", k("ratings_name")]);
      expect(tab().textContent!.includes(k("ratings_off"))).toBe(!trackRunes);
    },
  );

  it("shows all 34 runes in Default's groups, alphabetical", async () => {
    await start();
    expect(ALL).toHaveLength(34);
    expect(all("[data-rune]")).toHaveLength(34);
    for (const group of [
      "great",
      "good",
      "risky",
      "poor",
      "avoid",
      "neutral",
    ]) {
      expect(runesIn(group), group).toEqual(
        ALL.filter((id) => (DEFAULT[id] ?? "neutral") === group),
      );
    }
    expect(all("[data-differs]")).toEqual([]);
    expect(chip("oath").textContent).toContain("!");
    expect(chip("opulent").textContent).not.toContain("!");
  });
});

describe("moving runes", () => {
  it("a drag on Default makes My preset", async () => {
    const app = await start();
    await drag("fire", row("avoid"));
    expect(groupOf("fire")).toBe("avoid");
    expect(chip("fire").hasAttribute("data-differs")).toBe(true);
    expect(chip("fire").textContent).toContain("!");
    expect(all("[data-differs]")).toHaveLength(1);
    expect(selected()).toBe("My preset");
    expect(tab().textContent).toContain(k("preset_made"));
    expect(saves()).toHaveLength(0);
    expect(app.config().runePresets).toBeUndefined();
    const stored = await save(app);
    expect(stored!.active).toBe("My preset");
    expect(stored!.presets).toEqual([
      { name: "My preset", ratings: { ...DEFAULT, fire: "avoid" } },
    ]);
  });

  it("the note about the new preset goes with another preset", async () => {
    await start();
    await drag("fire", row("avoid"));
    await choose(0);
    expect(tab().textContent).not.toContain(k("preset_made"));
    expect(groupOf("fire")).toBe("neutral");
  });

  it("the note about the new preset is for a move on Default only, and goes when the change is undone", async () => {
    await start({ runePresets: storm() });
    await drag("fire", row("avoid"));
    expect(tab().textContent).not.toContain(k("preset_made"));
    await choose(0);
    await drag("fire", row("avoid"));
    expect(tab().textContent).toContain(k("preset_made"));
    await press(k("preset_reset"));
    await press(k("preset_yes"));
    expect(tab().textContent).not.toContain(k("preset_made"));
  });

  it("works with tracking off", async () => {
    await start({ trackRunes: false });
    await drag("fire", row("avoid"));
    expect(groupOf("fire")).toBe("avoid");
  });

  it("shows the name at the pointer and the row it would land in", async () => {
    await start();
    mouse(chip("fire"), "mousedown");
    mouse(row("great"), "mousemove", 40);
    await flush();
    expect(one("[data-dragged]")!.textContent!.trim()).toBe("fire");
    expect(all(".over")).toEqual([row("great")]);
    mouse(row("great"), "mouseup", 40, 0);
    await flush();
    expect(one("[data-dragged]")).toBeNull();
    expect(all(".over")).toEqual([]);
  });

  it("Cancel leaves the presets as they were, after a move and after Delete", async () => {
    const app = await start({ runePresets: storm() });
    await drag("fire", row("great"));
    await cancel(app);
    expect(saves()).toHaveLength(0);
    expect(app.config().runePresets).toEqual(storm());

    await open(app);
    await press(k("preset_delete"));
    await press(k("preset_yes"));
    expect(options()).toEqual([k("preset_default")]);
    await cancel(app);
    expect(saves()).toHaveLength(0);
    expect(app.config().runePresets).toEqual(storm());
  });

  it("a drop on its own row or outside changes nothing", async () => {
    const app = await start();
    await drag("fire", row("neutral"));
    await drag("fire", tab());
    expect(inWindow(app).presets).toEqual([]);
    expect(selected()).toBe(k("preset_default"));
    expect(tab().textContent).not.toContain(k("preset_made"));
  });
});

describe("Not saved yet", () => {
  const unsaved = () => one("[data-unsaved]") !== null;

  it("shows from the first change until Save", async () => {
    const app = await start();
    expect(unsaved()).toBe(false);
    chip("fire").click();
    await flush();
    expect(unsaved()).toBe(false);
    await drag("fire", row("avoid"));
    expect(one("[data-unsaved]")!.textContent).toBe(k("ratings_unsaved"));
    await save(app);
    await open(app);
    expect(groupOf("fire")).toBe("avoid");
    expect(unsaved()).toBe(false);
  });

  it("goes when the change is undone, and with Cancel", async () => {
    const app = await start({ runePresets: storm() });
    await drag("fire", row("avoid"));
    expect(unsaved()).toBe(true);
    await drag("fire", row("neutral"));
    expect(unsaved()).toBe(false);
    await choose(0);
    expect(unsaved()).toBe(true);
    await cancel(app);
    await open(app);
    expect(unsaved()).toBe(false);
  });
});

it("Not saved yet shows after New, Rename, Reset and Delete", async () => {
  const edits: Array<() => Promise<void>> = [
    async () => {
      await press(k("preset_new"));
      await type("Bow");
      await press(k("preset_ok"));
    },
    async () => {
      await press(k("preset_rename"));
      await type("Spear");
      await press(k("preset_ok"));
    },
    async () => {
      await press(k("preset_reset"));
      await press(k("preset_yes"));
    },
    async () => {
      await press(k("preset_delete"));
      await press(k("preset_yes"));
    },
  ];
  const app = await start({ runePresets: storm() });
  for (const edit of edits) {
    expect(one("[data-unsaved]")).toBeNull();
    await edit();
    expect(one("[data-unsaved]")).not.toBeNull();
    await cancel(app);
    await open(app);
  }
});

describe("opening the tab", () => {
  it("saves nothing", async () => {
    const app = await start();
    await cancel(app);
    expect(saves()).toHaveLength(0);
    expect(app.config().runePresets).toBeUndefined();
  });

  it("Save then keeps the runes the player has seen, and no preset", async () => {
    const app = await start();
    const stored = await save(app);
    expect([...stored!.knownRunes!].sort()).toEqual(ALL);
    expect(stored!.active).toBeNull();
    expect(stored!.presets).toEqual([]);
  });
});

describe("the preset row", () => {
  it("can't rename, delete or reset Default", async () => {
    await start();
    for (const action of ["rename", "delete", "reset"]) {
      expect(button(k(`preset_${action}`))!.disabled, action).toBe(true);
    }
    expect(button(k("preset_new"))!.disabled).toBe(false);
  });

  it("New, Rename, Reset and Delete", async () => {
    const app = await start({ runePresets: storm() });
    await press(k("preset_new"));
    expect(document.activeElement).toBe(input());
    expect(input()!.value).toBe("");
    await type("  Bow  ");
    await press(k("preset_ok"));
    expect(input()).toBeNull();
    expect(selected()).toBe("Bow");
    expect(groupOf("tempest")).toBe("avoid");

    await press(k("preset_rename"));
    expect(input()!.value).toBe("Bow");
    await type("Spear");
    await key(input()!, "Enter");
    expect(options()).toEqual([k("preset_default"), "Storm", "Spear"]);

    await press(k("preset_reset"));
    expect(tab().textContent).toContain(k("preset_ask_reset"));
    await press(k("preset_no"));
    expect(groupOf("tempest")).toBe("avoid");
    await press(k("preset_reset"));
    await press(k("preset_yes"));
    expect(groupOf("tempest")).toBe("neutral");
    expect(all("[data-differs]")).toEqual([]);

    await press(k("preset_delete"));
    expect(tab().textContent).toContain(k("preset_ask_delete"));
    await press(k("preset_no"));
    expect(selected()).toBe("Spear");
    await press(k("preset_delete"));
    await press(k("preset_yes"));
    expect(selected()).toBe(k("preset_default"));
    const stored = await save(app);
    expect(stored!.presets.map((p) => p.name)).toEqual(["Storm"]);
  });

  it("Save keeps a name being typed", async () => {
    await start();
    await press(k("preset_new"));
    await type("Bow");
    await press("Save");
    expect(saves()).toHaveLength(1);
    expect((lastSaved().runePresets as RunePresets).active).toBe("Bow");
    expect((lastSaved().runePresets as RunePresets).presets[0].name).toBe(
      "Bow",
    );
  });

  it.each(["", "storm"])(
    "Save drops the name %j and keeps the rest",
    async (name) => {
      await start({ runePresets: storm() });
      await drag("fire", row("great"));
      await press(k("preset_new"));
      await type(name);
      await press("Save");
      expect(saves()).toHaveLength(1);
      const stored = lastSaved().runePresets as RunePresets;
      expect(stored.presets).toEqual([
        { name: "Storm", ratings: { tempest: "avoid", fire: "great" } },
      ]);
    },
  );

  it("leaving the field with a taken name closes it", async () => {
    const app = await start({ runePresets: storm() });
    await press(k("preset_new"));
    await type("Storm");
    chip("fire").focus();
    await flush();
    expect(input()).toBeNull();
    expect(inWindow(app).presets).toHaveLength(1);
  });

  it("a press on the row beside the field, or on its label, keeps the field", async () => {
    await start();
    await press(k("preset_new"));
    const label = input()!.closest("label")!;
    for (const el of [label, label.parentElement!]) {
      const e = new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(e);
      expect(e.defaultPrevented).toBe(true);
    }
    const inField = new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
    });
    input()!.dispatchEvent(inField);
    expect(inField.defaultPrevented).toBe(false);
  });

  it("Rename may change only the capitals of the name", async () => {
    const app = await start({ runePresets: storm() });
    await press(k("preset_rename"));
    await type("storm");
    await key(input()!, "Enter");
    expect(inWindow(app).presets.map((p) => p.name)).toEqual(["storm"]);
  });

  it("the questions and notes name the preset", async () => {
    await start({ runePresets: storm(), messages: NAMING });
    await press(k("preset_delete"));
    expect(tab().textContent).toContain('Delete "Storm"?');
    await press(k("preset_no"));
    await press(k("preset_reset"));
    expect(tab().textContent).toContain('Make "Storm" a copy');
    await press(k("preset_no"));
    await press(k("preset_new"));
    await type("Storm");
    await key(input()!, "Enter");
    expect(tab().textContent).toContain('a preset called "Storm"');
    await key(input()!, "Escape");
    await choose(0);
    await drag("fire", row("avoid"));
    expect(tab().textContent).toContain('in a new preset, "My preset"');
  });

  it("a taken or too long name shows why; Escape and Cancel give up", async () => {
    const app = await start({ runePresets: storm() });
    await press(k("preset_new"));
    await type("Storm");
    await key(input()!, "Enter");
    expect(tab().textContent).toContain(k("preset_taken"));
    await type("x".repeat(41));
    await press(k("preset_ok"));
    expect(tab().textContent).toContain(k("preset_too_long"));
    await key(input()!, "Escape");
    expect(input()).toBeNull();
    await press(k("preset_new"));
    await type("Bow");
    await press(k("preset_cancel"));
    expect(input()).toBeNull();
    await press(k("preset_new"));
    await type("");
    await key(input()!, "Enter");
    expect(input()).toBeNull();
    expect(inWindow(app).presets.map((p) => p.name)).toEqual(["Storm"]);
  });

  it("a preset called null, or Default, can be selected and is shown as selected", async () => {
    const app = await start({
      runePresets: {
        version: 1,
        active: null,
        presets: [
          { name: "null", ratings: { fire: "great" } },
          { name: "Default", ratings: { cold: "great" } },
        ],
      },
    });
    expect(selected()).toBe(k("preset_default"));
    await choose(1);
    expect(selected()).toBe("null");
    expect(groupOf("fire")).toBe("great");
    await choose(2);
    expect(selected()).toBe("Default");
    expect(menu().selectedIndex).toBe(2);
    expect(groupOf("cold")).toBe("great");
    expect((await save(app))!.active).toBe("Default");
  });
});

describe("the new tag", () => {
  const without = (id: string) =>
    storm({ knownRunes: ALL.filter((r) => r !== id) });

  it("is on nothing at the first visit", async () => {
    await start({ runePresets: storm() });
    expect(tagged()).toEqual([]);
  });

  it("is on the unseen rune until it is clicked, but stays after Cancel", async () => {
    const app = await start({ runePresets: without("fire") });
    expect(tagged()).toEqual(["fire"]);
    chip("fire").click();
    await flush();
    expect(tagged()).toEqual([]);
    await cancel(app);
    await open(app);
    expect(tagged()).toEqual(["fire"]);
  });

  it.each(["Enter", " "])("goes on the key %j", async (pressed) => {
    await start({ runePresets: without("fire") });
    await key(chip("fire"), pressed);
    expect(tagged()).toEqual([]);
  });

  it("goes after a move", async () => {
    const app = await start({ runePresets: without("fire") });
    await drag("fire", row("great"));
    expect(tagged()).toEqual([]);
    expect([...inWindow(app).knownRunes!].sort()).toEqual(ALL);
  });
});

describe("what can't be read can't be edited", () => {
  it.each(["rune-ratings.json", "rune-texts.json"])(
    "a failed %s",
    async (missing) => {
      const app = await start({
        files: Object.fromEntries(
          Object.entries(files).filter(([name]) => name !== missing),
        ),
      });
      expect(tab().textContent).toContain(k("ratings_failed"));
      expect(all("[data-rune], [data-group], select")).toEqual([]);
      expect(button(k("preset_new"))).toBeUndefined();
      expect(await save(app)).toBeUndefined();
    },
  );

  it("a newer version", async () => {
    const newer = { version: 2, presets: 3, more: ["x"] };
    const app = await start({ runePresets: newer });
    expect(tab().textContent).toContain(k("ratings_locked"));
    expect(runesIn("risky")).toEqual(["oath"]);
    await drag("fire", row("great"));
    expect(groupOf("fire")).toBe("neutral");
    chip("fire").click();
    await flush();
    expect(menu().disabled).toBe(true);
    for (const action of ["new", "rename", "delete", "reset"]) {
      expect(button(k(`preset_${action}`))!.disabled, action).toBe(true);
    }
    expect(await save(app)).toEqual(newer);
  });
});

describe("the box", () => {
  const hover = async (el: Element, on = true) => {
    el.dispatchEvent(new MouseEvent(on ? "mouseenter" : "mouseleave"));
    await flush();
  };

  it("explains the rune or group under the pointer, else the clicked rune", async () => {
    await start();
    expect(box().textContent).toContain(k("ratings_hint"));

    await hover(chip("fire"));
    for (const text of [
      "fire",
      texts.runes.fire.normal,
      texts.runes.fire.power,
      k("rune_normal"),
      k("rune_power"),
    ]) {
      expect(box().textContent).toContain(text);
    }
    expect(box().querySelector("img")!.getAttribute("src")).toContain(
      "images/expedition/runes/fire.webp",
    );
    await hover(chip("fire"), false);
    expect(box().textContent).toContain(k("ratings_hint"));

    chip("bait").click();
    await flush();
    expect(box().textContent).toContain(texts.runes.bait.normal);
    expect(box().querySelector("img")).toBeNull();

    await hover(row("risky").querySelector("[data-group-name]")!);
    expect(box().textContent).toContain(k("meaning_risky"));
    await hover(row("risky").querySelector("[data-group-name]")!, false);
    expect(box().textContent).toContain(texts.runes.bait.normal);
  });

  it("lets go of the dragged rune when the drag ends", async () => {
    await start();
    await hover(chip("fire"));
    mouse(chip("fire"), "mousedown");
    mouse(row("great"), "mousemove", 40);
    await flush();
    await hover(chip("fire"), false);
    mouse(row("great"), "mouseup", 40, 0);
    await flush();
    expect(box().textContent).toContain(k("ratings_hint"));
  });

  it("the runes can be reached and chosen with the keyboard", async () => {
    await start();
    expect(all("[data-rune]").every((el) => el.tabIndex === 0)).toBe(true);
    await key(chip("fire"), "Enter");
    expect(chip("fire").getAttribute("aria-pressed")).toBe("true");
    expect(chip("cold").getAttribute("aria-pressed")).toBe("false");
  });

  it("doesn't change during a drag", async () => {
    await start();
    await hover(chip("fire"));
    mouse(chip("fire"), "mousedown");
    mouse(row("great"), "mousemove", 40);
    await hover(chip("fire"), false);
    await hover(chip("opulent"));
    expect(box().textContent).toContain(texts.runes.fire.normal);
  });
});
