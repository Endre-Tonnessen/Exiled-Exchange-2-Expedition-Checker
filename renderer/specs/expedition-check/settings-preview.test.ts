import { describe, it, expect } from "vitest";
import { NAME_PREVIEW_ROWS, PREVIEW_ROWS, RUNE_LEGEND, previewRow } from "@/web/expedition-check/settings-preview";
import { loadCombinationTable } from "./replay-support";
import { resolveRecipe } from "@/web/expedition-check/rune-identity";
import { resolvePreset } from "@/web/expedition-check/rune-presets";
import type { RuneRatingsFile } from "@/web/expedition-check/rune-value";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const shipped: RuneRatingsFile = JSON.parse(
  readFileSync(resolve(__dirname, "../../public/data/expedition/rune-ratings.json"), "utf8"),
);

// The settings cards render these rows, so they have to contain every situation a card
// is meant to teach; otherwise two cards could look identical.
describe("PREVIEW_ROWS", () => {
  const shown = PREVIEW_ROWS.map((r) => previewRow(r, resolvePreset(null, shipped)));
  const gilded = shown.map((r) => r.row.runes.filter((x) => x.carriesForward));

  it("has a gilded great rune, a gilded dangerous one and ordinary gilded runes (R61)", () => {
    const groups = gilded.flat().map((r) => r.group);
    expect(groups).toEqual(expect.arrayContaining(["great", "risky", "good", "neutral"]));
  });

  it("follows the selected preset, and is Neutral without ratings", () => {
    const own = resolvePreset(
      { version: 1, active: "X", presets: [{ name: "X", ratings: { opulent: "avoid" } }] },
      shipped,
    );
    const group = (verdicts: typeof own | null) => previewRow(PREVIEW_ROWS[0], verdicts).row.runes[3].group;
    expect([group(own), group(null)]).toEqual(["avoid", "neutral"]);
    expect(PREVIEW_ROWS[0].row.runes[3].group).toBe("neutral"); // the sample itself stays as it was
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

// The legend is written by hand, so a changed Default would leave it teaching the old one.
it("the legend shows the shipped ratings", () => {
  const verdicts = resolvePreset(null, shipped);
  for (const { runeId, group } of RUNE_LEGEND.flatMap((l) => l.runes))
    expect({ runeId, group }).toEqual({ runeId, group: verdicts.get(runeId!)?.group ?? "neutral" });
});

it("NAME_PREVIEW_ROWS have names short enough for a half-width card", () => {
  expect(NAME_PREVIEW_ROWS.every((r) => `${r.row.quantity}x ${r.row.displayName}`.length <= 16)).toBe(true);
});
