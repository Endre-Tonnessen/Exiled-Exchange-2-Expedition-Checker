import { describe, it, expect } from "vitest";
import {
  resolveRowRunes,
  runesForRewardRow,
} from "@/web/expedition-check/rune-value";
import type { CombinationTable } from "@/web/expedition-check/rune-identity";

// Task 5: the reward text picks the recipe, vision only supplies per-slot gilding.
const table: CombinationTable = {
  combinations: [
    { name: "Skyfall", level: 20, runes: ["opulent", "oath", "sky"] },
    // Same name, other level and count: only the strip's count can split these.
    { name: "Windrise", level: 0, runes: ["cold", "fire"] },
    { name: "Windrise", level: 20, runes: ["cold", "fire", "sky", "oath"] },
    { name: "Chaos Orb", level: null, runes: ["fire", "cold"] },
    { name: "Chaos Orb", level: null, runes: ["lightning", "cold"] },
    { name: "Duo Charm", level: 20, runes: ["fire", "cold"] },
  ],
};
const ratings = {
  runes: [
    { id: "opulent", rating: "great" as const, why: "rarity" },
    { id: "oath", rating: "trap" as const, why: "no loot" },
  ],
};
const cell = (carriesForward: boolean, tier: "none" | "blue" = "none") => ({
  carriesForward,
  tier,
});
const strip = (cells: ReturnType<typeof cell>[]) => ({ y: 0, height: 0.1, cells });

describe("resolveRowRunes (name-first)", () => {
  it("a resolved name with no strip shows its runes with carriesForward null", () => {
    const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", null);
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
    expect(runes.map((r) => r.rating)).toEqual(["great", "trap", "unrated"]);
    expect(runes.every((r) => r.carriesForward === null)).toBe(true);
    expect(runes.every((r) => r.tier === "none")).toBe(true);
  });

  it("a strip whose cell count equals the recipe's carries gilding per slot", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      strip([cell(false, "blue"), cell(true), cell(false)]),
    );
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
    expect(runes.map((r) => r.carriesForward)).toEqual([false, true, false]);
    // Tier and cage are independent layers: slot 0 has a frame colour but no
    // cage, slot 1 is caged with a plain frame. "blue" is the one non-plain
    // frame colour actually observed (there is no gold frame, only a gold cage).
    expect(runes[0].tier).toBe("blue");
    expect(runes[1].tier).toBe("none");
  });

  it("several gilded slots all survive", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      strip([cell(true), cell(false), cell(true)]),
    );
    expect(runes.filter((r) => r.carriesForward).map((r) => r.runeId)).toEqual([
      "opulent",
      "sky",
    ]);
  });

  it("a strip whose cell count differs gives names with null gilding (no shifted slots)", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      strip([cell(true), cell(false)]),
    );
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
    expect(runes.every((r) => r.carriesForward === null)).toBe(true);
  });

  // A 3-slot recipe, a 2-cell strip: the cells cannot be paired, but the gold
  // profile cuts the strip into the recipe's 3 slots. Bars (narrow peaks) at the
  // edges of slots 0 and 2.
  const barProfile = () => {
    const p = new Array<number>(96).fill(0);
    for (const b of [0, 31, 64, 95]) p[b] = 0.5;
    return p;
  };
  // Detected cells 0.1 of the region apart: 0.3 / (3 slots * 0.1) = 1.0 of the cell pitch.
  const withProfile = (cells: ReturnType<typeof cell>[], width = 0.3) => ({
    ...strip(cells.map((c, i) => ({ ...c, x: 0.05 + i * 0.1 }))),
    strip: { x: 0.05, width, goldProfile: barProfile() },
  });

  it("a strip whose cell count differs is cut into the recipe's slots by its gold profile", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      withProfile([cell(true), cell(false)]),
      1, // pitch 0.3 / (3 * 0.1) = 1.0 band heights
    );
    expect(runes.map((r) => r.carriesForward)).toEqual([true, false, true]);
  });

  it("an implausible pitch leaves the gilding null", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      withProfile([cell(true), cell(false)]),
      5, // 5.0 band heights per slot
    );
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
    expect(runes.every((r) => r.carriesForward === null)).toBe(true);
  });

  it("a strip one cell short gives null gilding, not shifted slots", () => {
    // Recipe of 3, 2 cells detected 0.1 apart and a strip only 0.2 wide: the 3
    // slots would each be 0.067 wide and land on the wrong runes.
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      withProfile([cell(true), cell(false)], 0.2),
      1,
    );
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
    expect(runes.every((r) => r.carriesForward === null)).toBe(true);
  });

  it("a one-cell strip of a 2-rune recipe gives null gilding", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Level 20: Duo Charm",
      withProfile([cell(true)], 0.2),
      1,
    );
    expect(runes.map((r) => r.runeId)).toEqual(["fire", "cold"]);
    expect(runes.every((r) => r.carriesForward === null)).toBe(true);
  });

  it("without a region aspect the profile is not used", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      withProfile([cell(true), cell(false)]),
    );
    expect(runes.every((r) => r.carriesForward === null)).toBe(true);
  });

  it("matching counts: a cell that says gilded stays gilded, a profile peak adds one", () => {
    const runes = resolveRowRunes(
      table,
      ratings,
      "Skill Level 20: Skyfall",
      withProfile([cell(false), cell(true), cell(false)]),
      1,
    );
    // slot 0 and 2 from the profile, slot 1 from the cells
    expect(runes.map((r) => r.carriesForward)).toEqual([true, true, true]);
  });

  it("an ambiguous name gives no runes", () => {
    expect(resolveRowRunes(table, ratings, "3x Chaos Orb", null)).toEqual([]);
    expect(
      resolveRowRunes(table, ratings, "3x Chaos Orb", strip([cell(true), cell(false)])),
    ).toEqual([]);
  });

  it("an unknown name gives no runes", () => {
    expect(resolveRowRunes(table, ratings, "Totally Unknown Reward", null)).toEqual([]);
  });

  it("the strip's cell count is the countHint", () => {
    const four = resolveRowRunes(
      table,
      ratings,
      "Windrise",
      strip([cell(false), cell(false), cell(true), cell(false)]),
    );
    expect(four.map((r) => r.runeId)).toEqual(["cold", "fire", "sky", "oath"]);
    expect(four.map((r) => r.carriesForward)).toEqual([false, false, true, false]);
    const two = resolveRowRunes(table, ratings, "Windrise", strip([cell(true), cell(false)]));
    expect(two.map((r) => r.runeId)).toEqual(["cold", "fire"]);
    // Without a strip the text alone cannot tell the two Windrise recipes apart.
    expect(resolveRowRunes(table, ratings, "Windrise", null)).toEqual([]);
  });

  it("a wrong count cannot override a text-certain recipe", () => {
    const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", strip([cell(true)]));
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
  });
});

describe("runesForRewardRow", () => {
  it("with trackRunes off, returns [] and nothing is resolved", () => {
    // A table that throws on any access proves resolveRecipe never ran.
    const trap = new Proxy(
      {},
      {
        get() {
          throw new Error("table touched while trackRunes is off");
        },
      },
    ) as unknown as CombinationTable;
    expect(
      runesForRewardRow(false, trap, ratings, "Skill Level 20: Skyfall", strip([cell(true)])),
    ).toEqual([]);
  });

  it("with trackRunes on and data still loading, returns []", () => {
    expect(runesForRewardRow(true, null, ratings, "Skyfall", null)).toEqual([]);
  });

  it("with trackRunes on, resolves like resolveRowRunes", () => {
    expect(
      runesForRewardRow(true, table, ratings, "Skill Level 20: Skyfall", null).map(
        (r) => r.runeId,
      ),
    ).toEqual(["opulent", "oath", "sky"]);
  });
});
