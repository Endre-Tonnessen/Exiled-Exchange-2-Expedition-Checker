import { describe, it, expect } from "vitest";
import {
  resolveRowRunes,
  trustedColumns,
  runesForRewardRow,
  type RuneVerdicts,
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
const ratings: RuneVerdicts = new Map([
  ["opulent", { group: "great", why: "rarity" }],
  ["oath", { group: "risky", why: "allies" }],
]);
const strip = (count: number, tiers: Record<number, "blue"> = {}) => ({
  cells: Array.from({ length: count }, (_, i) => ({ tier: tiers[i] ?? ("none" as const) })),
});

describe("resolveRowRunes (name-first)", () => {
  it("a resolved name with no strip shows its runes with carriesForward null", () => {
    const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", null, []);
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
    expect(runes.map((r) => r.group)).toEqual(["great", "risky", "neutral"]);
    expect(runes.every((r) => r.carriesForward === null)).toBe(true);
    expect(runes.every((r) => r.tier === "none")).toBe(true);
  });

  it("gilding is the panel's gilded columns, by slot", () => {
    const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", strip(3, { 0: "blue" }), [
      false,
      true,
      false,
    ]);
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
    expect(runes.map((r) => r.carriesForward)).toEqual([false, true, false]);
    // Tier and cage are independent layers: slot 0 has a frame colour but no
    // cage, slot 1 is caged with a plain frame. "blue" is the one non-plain
    // frame colour actually observed (there is no gold frame, only a gold cage).
    expect(runes[0].tier).toBe("blue");
    expect(runes[1].tier).toBe("none");
  });

  it("several gilded slots all survive", () => {
    const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", strip(3), [
      true,
      false,
      true,
    ]);
    expect(runes.filter((r) => r.carriesForward).map((r) => r.runeId)).toEqual(["opulent", "sky"]);
  });

  it("a row with no strip, or a miscounted one, takes the panel's answer", () => {
    for (const s of [null, strip(2)]) {
      const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", s, [false, true, false, true]);
      expect(runes.map((r) => r.carriesForward)).toEqual([false, true, false]);
    }
  });

  it("a column the panel could not settle, or never saw, is unknown", () => {
    const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", strip(3), [null, false]);
    expect(runes.map((r) => r.carriesForward)).toEqual([null, false, null]);
  });

  it("each rune gets its verdict; one without is Neutral, as is every rune while they load", () => {
    const shown = (verdicts: RuneVerdicts | null) =>
      resolveRowRunes(table, verdicts, "Skill Level 20: Skyfall", null, []).map((r) => [r.group, r.why]);
    expect(shown(ratings)).toEqual([["great", "rarity"], ["risky", "allies"], ["neutral", null]]);
    expect(shown(null)).toEqual(Array(3).fill(["neutral", null]));
  });

  it("an ambiguous name gives no runes", () => {
    expect(resolveRowRunes(table, ratings, "3x Chaos Orb", null, [])).toEqual([]);
    expect(
      resolveRowRunes(table, ratings, "3x Chaos Orb", strip(2), [true, false]),
    ).toEqual([]);
  });

  it("an unknown name gives no runes", () => {
    expect(resolveRowRunes(table, ratings, "Totally Unknown Reward", null, [])).toEqual([]);
  });

  it("the strip's cell count is the countHint", () => {
    const four = resolveRowRunes(
      table,
      ratings,
      "Windrise",
      strip(4),
      [false, false, true, false],
    );
    expect(four.map((r) => r.runeId)).toEqual(["cold", "fire", "sky", "oath"]);
    expect(four.map((r) => r.carriesForward)).toEqual([false, false, true, false]);
    const two = resolveRowRunes(table, ratings, "Windrise", strip(2), []);
    expect(two.map((r) => r.runeId)).toEqual(["cold", "fire"]);
    // Without a strip the text alone cannot tell the two Windrise recipes apart.
    expect(resolveRowRunes(table, ratings, "Windrise", null, [])).toEqual([]);
  });

  it("a wrong count cannot override a text-certain recipe", () => {
    const runes = resolveRowRunes(table, ratings, "Skill Level 20: Skyfall", strip(1), []);
    expect(runes.map((r) => r.runeId)).toEqual(["opulent", "oath", "sky"]);
  });
});

describe("trustedColumns", () => {
  const row = (text: string, count: number | null) => ({ text, strip: count === null ? null : strip(count) });
  const columns = [false, true, false];
  const SKYFALL = "Skill Level 20: Skyfall"; // 3 runes
  const DUO = "Level 20: Duo Charm"; // 2 runes

  it("keeps the columns when the detected cells match the named recipes", () => {
    expect(trustedColumns(table, [row(SKYFALL, 3), row(DUO, 2), row(DUO, 1)], columns)).toEqual(columns);
  });

  it("drops them when most rows are a cell short: every column would name the wrong rune", () => {
    expect(trustedColumns(table, [row(SKYFALL, 2), row(DUO, 1), row(DUO, 2)], columns)).toEqual([]);
    expect(trustedColumns(table, [row(SKYFALL, 2), row(DUO, 2)], columns)).toEqual([]);
  });

  it("a name with several recipes vouches when one of them has the detected cell count", () => {
    expect(trustedColumns(table, [row("Windrise", 2)], columns)).toEqual(columns); // 2 or 4 runes
    expect(trustedColumns(table, [row("Windrise", 3)], columns)).toEqual([]);
  });

  it("drops them when no row can vouch: no strip, or a name in no recipe", () => {
    expect(trustedColumns(table, [row(SKYFALL, null), row("Nonsense", 3)], columns)).toEqual([]);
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
      runesForRewardRow(false, trap, ratings, "Skill Level 20: Skyfall", strip(1), [true]),
    ).toEqual([]);
  });

  it("with trackRunes on and data still loading, returns []", () => {
    expect(runesForRewardRow(true, null, ratings, "Skyfall", null, [])).toEqual([]);
  });

  it("with trackRunes on, resolves like resolveRowRunes", () => {
    expect(
      runesForRewardRow(true, table, ratings, "Skill Level 20: Skyfall", null, []).map(
        (r) => r.runeId,
      ),
    ).toEqual(["opulent", "oath", "sky"]);
  });
});
