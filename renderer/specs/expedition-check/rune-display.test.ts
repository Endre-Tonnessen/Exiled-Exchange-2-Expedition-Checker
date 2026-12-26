import { describe, it, expect } from "vitest";
import {
  gildingUnread,
  migrateRuneDisplay,
  runeClass,
  runeTitle,
  runesToShow,
  type RuneDisplayMode,
} from "@/web/expedition-check/rune-display";
import type { ResolvedRune } from "@/web/expedition-check/rune-value";

const rune = (
  index: number,
  runeId: string,
  rating: ResolvedRune["rating"],
  carriesForward: boolean | null,
): ResolvedRune => ({ index, runeId, rating, why: null, carriesForward, tier: "none" });

describe("runesToShow", () => {
  const row = [
    rune(0, "time", "good", false),
    rune(1, "wisdom", "poor", true),
    rune(2, "opulent", "great", null),
    rune(3, "tidal", "unrated", true),
  ];

  // FINDINGS R61: naming only great and trap left 266 of 322 recipes blank, which looked
  // like rune tracking did not work.
  it("gilded: every gilded rune whatever its rating, in the game's order, and nothing else", () => {
    expect(runesToShow(row, "gilded").map((r) => r.runeId)).toEqual(["wisdom", "tidal"]);
  });

  it("gilded: a plain trap is not shown, it does not stay (owner)", () => {
    expect(runesToShow([rune(0, "oath", "trap", false)], "gilded")).toEqual([]);
  });

  it("all: every rune in the game's order", () => {
    expect(runesToShow(row, "all")).toEqual(row);
  });
});

describe("runeClass", () => {
  it("only a gilded rune gets its rating's colour and the gold underline", () => {
    expect(runeClass(rune(0, "a", "trap", true))).toMatch(/bg-red-800.*decoration-yellow-500/);
    expect(runeClass(rune(0, "a", "great", true))).toMatch(/bg-green-800.*decoration-yellow-500/);
    expect(runeClass(rune(0, "a", "unrated", true))).toContain("decoration-yellow-500");
  });

  it("a plain or unread rune looks the same whatever its rating: no alarm for this Remnant only", () => {
    const plain = runeClass(rune(0, "a", "unrated", false));
    for (const carries of [false, null]) {
      expect(runeClass(rune(0, "a", "trap", carries))).toBe(plain);
      expect(runeClass(rune(0, "a", "great", carries))).toBe(plain);
    }
    expect(plain).not.toMatch(/bg-|decoration/);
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
    expect(runeTitle(rune(0, "a", "trap", true))).toContain("this Remnant and every later one");
    expect(runeTitle(rune(0, "a", "trap", null))).toContain("not read");
    expect(runeTitle(rune(0, "a", "trap", false))).not.toMatch(/every later one|not read/);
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
