import { describe, it, expect } from "vitest";
import {
  gildingUnread,
  migrateRuneDisplay,
  runeClass,
  runeFrame,
  runeTitle,
  runesToShow,
  showsDanger,
  type RuneDisplayMode,
} from "@/web/expedition-check/rune-display";
import { RUNE_GROUPS, type RuneGroup } from "@/web/expedition-check/rune-groups";
import type { ResolvedRune } from "@/web/expedition-check/rune-value";

const rune = (
  index: number,
  runeId: string,
  group: RuneGroup,
  carriesForward: boolean | null,
): ResolvedRune => ({ index, runeId, group, carriesForward, tier: "none" });

describe("runesToShow", () => {
  const row = [
    rune(0, "time", "good", false),
    rune(1, "wisdom", "poor", true),
    rune(2, "opulent", "great", null),
    rune(3, "tidal", "neutral", true),
  ];

  // FINDINGS R61: naming only great and dangerous left 266 of 322 recipes blank, which looked
  // like rune tracking did not work.
  it("gilded: every gilded rune whatever its rating, in the game's order, and nothing else", () => {
    expect(runesToShow(row, "gilded").map((r) => r.runeId)).toEqual(["wisdom", "tidal"]);
  });

  it("gilded: a plain dangerous rune is not shown, it does not stay (owner)", () => {
    expect(runesToShow([rune(0, "oath", "risky", false)], "gilded")).toEqual([]);
  });

  it("all: every rune in the game's order", () => {
    expect(runesToShow(row, "all")).toEqual(row);
  });
});

describe("how a rune looks", () => {
  const look = (group: RuneGroup, carries: boolean | null) => {
    const r = rune(0, "a", group, carries);
    return { text: runeClass(r), frame: runeFrame(r), mark: showsDanger(r) };
  };

  it("a gilded rune shows its group", () => {
    expect(look("great", true).text).toMatch(/bg-green-800/);
    expect(look("good", true).text).toMatch(/text-green-400/);
    expect(look("poor", true).text).toMatch(/text-orange-400/);
    expect(look("neutral", true).text).toMatch(/text-gray-200/);
    expect(look("risky", true).text).toBe(look("good", true).text);
    expect(look("risky", true).frame).toMatch(/border-red-600/);
    expect(look("avoid", true).frame).toMatch(/bg-red-800/);
    expect(look("avoid", true).text).toMatch(/text-white/);
    for (const group of RUNE_GROUPS) {
      expect(look(group, true).text).toContain("decoration-yellow-500");
      expect(look(group, true).mark).toBe(group === "risky" || group === "avoid");
    }
  });

  it("no two groups look the same", () => {
    const looks = RUNE_GROUPS.map((group) => JSON.stringify(look(group, true)));
    expect(new Set(looks).size).toBe(RUNE_GROUPS.length);
  });

  it("only the two dangerous groups get a frame", () => {
    for (const group of ["great", "good", "poor", "neutral"] as const)
      expect(look(group, true).frame).toBe("");
  });

  it("a plain or unread rune looks the same in every group: no alarm for this Remnant only", () => {
    for (const group of RUNE_GROUPS)
      for (const carries of [false, null])
        expect(look(group, carries)).toEqual({ text: "text-gray-500", frame: "", mark: false });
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

  it("says the group and what the rune does, before what the frame means", () => {
    const info = { normal: "Summons allies.", power: "More of them." };
    expect(runeTitle(rune(0, "oath", "risky", true), info)).toBe(
      "oath (risky)\nSummons allies.\nWith Power: More of them.\n\n" +
        "Gold frame: affects this Remnant and every later one.",
    );
    expect(runeTitle(rune(0, "oath", "avoid", false))).toBe("oath (avoid)");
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
