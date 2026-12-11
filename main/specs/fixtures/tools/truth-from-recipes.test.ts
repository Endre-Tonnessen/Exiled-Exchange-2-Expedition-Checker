import { describe, expect, it } from "vitest";
import { truthFromTextRows } from "./truth-from-recipes";

// A small hand-made table: only the shapes the tool must tell apart.
const table = {
  combinations: [
    { name: "Sovereign Alloy", level: 0, quantity: 0, runes: ["adaptive", "rebirth", "moon"] },
    { name: "Arcanist's Etcher", level: 0, quantity: 2, runes: ["lightning", "arcane"] },
    { name: "Arcanist's Etcher", level: 0, quantity: 4, runes: ["tidal", "adaptive"] },
    { name: "Skyfall", level: 0, quantity: 0, runes: ["tempest", "celestial"] },
    { name: "Skyfall", level: 20, quantity: 0, runes: ["tempest", "celestial", "wisdom"] },
    { name: "Twin", level: 0, quantity: 0, runes: ["a"] },
    { name: "Twin", level: 0, quantity: 0, runes: ["b"] },
    // quantity 1, as in the real table since PR #53: the count is in the name, not the field
    { name: "5x Random Currency", level: 0, quantity: 1, runes: ["x", "y"] },
    { name: "Healing Runes", level: 0, quantity: 0, runes: ["ward"] },
  ],
};

describe("truthFromTextRows", () => {
  it("builds a row from the recipe, in order, with no cage or tier claims", () => {
    const rows = truthFromTextRows([{ qty: 1, name: "Sovereign Alloy" }], table);
    expect(rows).toEqual([
      {
        rewardText: "1x Sovereign Alloy",
        cells: [{ runeId: "adaptive" }, { runeId: "rebirth" }, { runeId: "moon" }],
      },
    ]);
  });

  it("uses the quantity when the table distinguishes by it", () => {
    const two = truthFromTextRows([{ qty: 2, name: "Arcanist's Etcher" }], table);
    const four = truthFromTextRows([{ qty: 4, name: "Arcanist's Etcher" }], table);
    expect(two[0].cells.map((c) => c.runeId)).toEqual(["lightning", "arcane"]);
    expect(four[0].cells.map((c) => c.runeId)).toEqual(["tidal", "adaptive"]);
  });

  it("does not invent a recipe for a quantity the table lacks", () => {
    expect(() => truthFromTextRows([{ qty: 3, name: "Arcanist's Etcher" }], table)).toThrow(
      "unknown: Arcanist's Etcher",
    );
  });

  it("unifies curly apostrophes and case", () => {
    const rows = truthFromTextRows([{ qty: 2, name: "arcanist’s etcher" }], table);
    expect(rows[0].cells).toHaveLength(2);
  });

  it("throws unknown for a name that is not in the table", () => {
    expect(() => truthFromTextRows([{ qty: 1, name: "Nonesuch" }], table)).toThrow("unknown: Nonesuch");
  });

  it("throws ambiguous when two recipes match name and quantity", () => {
    expect(() => truthFromTextRows([{ qty: 1, name: "Twin" }], table)).toThrow("ambiguous: Twin");
    // The table has Skyfall at two levels and a row without a level cannot pick one.
    expect(() => truthFromTextRows([{ qty: 1, name: "Skyfall" }], table)).toThrow("ambiguous: Skyfall");
  });

  it("picks the level from a 'Skill Level N: Name' row", () => {
    const l20 = truthFromTextRows([{ qty: 1, name: "Skill Level 20: Skyfall" }], table);
    expect(l20[0].rewardText).toBe("1x Skill Level 20: Skyfall");
    expect(l20[0].cells.map((c) => c.runeId)).toEqual(["tempest", "celestial", "wisdom"]);
    const l0 = truthFromTextRows([{ qty: 1, name: "Skill Level 0: Skyfall" }], table);
    expect(l0[0].cells).toHaveLength(2);
  });

  it("throws unknown for a level the table lacks", () => {
    expect(() => truthFromTextRows([{ qty: 1, name: "Skill Level 7: Skyfall" }], table)).toThrow("unknown:");
  });

  it("drops RuneHelper's Skill:/Support: prefix and finds a counted name", () => {
    expect(truthFromTextRows([{ qty: 1, name: "Support: Healing Runes" }], table)[0].cells).toEqual([
      { runeId: "ward" },
    ]);
    expect(truthFromTextRows([{ qty: 5, name: "Random Currency" }], table)[0].cells).toHaveLength(2);
  });
});
