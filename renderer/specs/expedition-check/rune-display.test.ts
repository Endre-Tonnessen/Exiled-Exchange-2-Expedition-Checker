import { describe, it, expect } from "vitest";
import {
  gildingUnread,
  migrateRuneDisplay,
  runeClass,
  runeTitle,
  runesToShow,
  showsDanger,
  type RuneDisplayMode,
} from "@/web/expedition-check/rune-display";
import type { ResolvedRune } from "@/web/expedition-check/rune-value";

const rune = (
  index: number,
  runeId: string,
  rating: ResolvedRune["rating"],
  carriesForward: boolean | null,
  dangerous = false,
): ResolvedRune => ({ index, runeId, rating, dangerous, why: null, carriesForward, tier: "none" });

describe("runesToShow", () => {
  const row = [
    rune(0, "time", "good", false),
    rune(1, "wisdom", "poor", true),
    rune(2, "opulent", "great", null),
    rune(3, "tidal", "unrated", true),
  ];

  // FINDINGS R61: naming only great and dangerous left 266 of 322 recipes blank, which looked
  // like rune tracking did not work.
  it("gilded: every gilded rune whatever its rating, in the game's order, and nothing else", () => {
    expect(runesToShow(row, "gilded").map((r) => r.runeId)).toEqual(["wisdom", "tidal"]);
  });

  it("gilded: a plain dangerous rune is not shown, it does not stay (owner)", () => {
    expect(runesToShow([rune(0, "oath", "good", false, true)], "gilded")).toEqual([]);
  });

  it("all: every rune in the game's order", () => {
    expect(runesToShow(row, "all")).toEqual(row);
  });
});

describe("runeClass", () => {
  it("only a gilded rune gets its rating's colour and the gold underline", () => {
    expect(runeClass(rune(0, "a", "good", true))).toMatch(/text-green-400.*decoration-yellow-500/);
    expect(runeClass(rune(0, "a", "great", true))).toMatch(/bg-green-800.*decoration-yellow-500/);
    expect(runeClass(rune(0, "a", "unrated", true))).toContain("decoration-yellow-500");
  });

  it("a plain or unread rune looks the same whatever its rating: no alarm for this Remnant only", () => {
    const plain = runeClass(rune(0, "a", "unrated", false));
    for (const carries of [false, null]) {
      expect(runeClass(rune(0, "a", "poor", carries))).toBe(plain);
      expect(runeClass(rune(0, "a", "great", carries))).toBe(plain);
    }
    expect(plain).not.toMatch(/bg-|decoration/);
  });
});

describe("showsDanger", () => {
  it("marks a gilded dangerous rune, whatever its rating", () => {
    expect(showsDanger(rune(0, "oath", "good", true, true))).toBe(true);
    expect(showsDanger(rune(0, "power", "great", true, false))).toBe(false);
  });

  it("does not mark a plain or unread one: it affects this Remnant only, or is unknown", () => {
    expect(showsDanger(rune(0, "oath", "good", false, true))).toBe(false);
    expect(showsDanger(rune(0, "oath", "good", null, true))).toBe(false);
  });

  it("leaves the rating's colour alone, so a dangerous rune can still read as a plus", () => {
    expect(runeClass(rune(0, "oath", "good", true, true))).toBe(runeClass(rune(0, "bond", "good", true)));
  });
});

describe("gildingUnread", () => {
  it("is true when any slot's frame is unknown", () => {
    expect(gildingUnread([rune(0, "a", "good", true), rune(1, "b", "good", null)], true)).toBe(true);
    expect(gildingUnread([rune(0, "a", "good", true), rune(1, "b", "good", false)], true)).toBe(false);
  });

  it("is true for a priced row that names no recipe, but not for stray text", () => {
    expect(gildingUnread([], true)).toBe(true);
    expect(gildingUnread([], false)).toBe(false);
  });
});

describe("runeTitle", () => {
  it("says what a gold frame means, and when it was not read", () => {
    expect(runeTitle(rune(0, "a", "good", true))).toContain("this Remnant and every later one");
    expect(runeTitle(rune(0, "a", "good", null))).toContain("not read");
    expect(runeTitle(rune(0, "a", "good", false))).not.toMatch(/every later one|not read/);
  });

  it("says that a rune is dangerous", () => {
    expect(runeTitle(rune(0, "a", "good", true, true))).toContain("(good, dangerous)");
    expect(runeTitle(rune(0, "a", "good", true))).not.toContain("dangerous");
  });
});

describe("migrateRuneDisplay", () => {
  it("both old gilded modes and a missing value become 'gilded'; 'all' stays", () => {
    const to = (runeDisplay?: string) => {
      const config = { runeDisplay: runeDisplay as RuneDisplayMode | undefined };
      migrateRuneDisplay(config);
      return config.runeDisplay;
    };
    expect([to("summary"), to("caged"), to(undefined), to("gilded")]).toEqual(Array(4).fill("gilded"));
    expect(to("all")).toBe("all");
  });
});
