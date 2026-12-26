import { describe, it, expect } from "vitest";
import { NAME_PREVIEW_ROWS, PREVIEW_ROWS } from "@/web/expedition-check/settings-preview";
import { loadCombinationTable } from "./replay-support";
import { resolveRecipe } from "@/web/expedition-check/rune-identity";

// The settings cards render these rows, so they have to contain every situation a card
// is meant to teach; otherwise two cards could look identical.
describe("PREVIEW_ROWS", () => {
  const gilded = PREVIEW_ROWS.map((r) => r.row.runes.filter((x) => x.carriesForward));

  it("has a gilded great rune, a gilded trap and ordinary gilded runes (R61)", () => {
    const ratings = gilded.flat().map((r) => r.rating);
    expect(ratings).toEqual(expect.arrayContaining(["great", "trap", "poor", "good"]));
  });

  it("has a row with two gilded runes", () => {
    expect(gilded.some((g) => g.length === 2)).toBe(true);
  });

  it("could be one panel: the game gilds the same slots in every row", () => {
    const slots = new Set(gilded.flat().map((r) => r.index));
    for (const { row } of PREVIEW_ROWS) {
      for (const r of row.runes) expect(r.carriesForward).toBe(slots.has(r.index));
    }
  });

  it("has a plain rune in every row, so Every rune differs from Only the runes that stay", () => {
    expect(PREVIEW_ROWS.every((r) => r.row.runes.some((x) => !x.carriesForward))).toBe(true);
  });

  it("has three distinct prices, so Coloured differs visibly from Plain", () => {
    expect(new Set(PREVIEW_ROWS.map((r) => r.row.priceText)).size).toBe(3);
  });

  it("shows real recipes: each named reward has exactly these runes", () => {
    const table = loadCombinationTable();
    for (const { row } of PREVIEW_ROWS) {
      const found = resolveRecipe(table, `${row.quantity}x ${row.displayName}`);
      expect(found.status === "resolved" && found.recipe.runes).toEqual(row.runes.map((r) => r.runeId));
    }
  });
});

it("NAME_PREVIEW_ROWS have names short enough for a half-width card", () => {
  expect(NAME_PREVIEW_ROWS.every((r) => `${r.row.quantity}x ${r.row.displayName}`.length <= 16)).toBe(true);
});
