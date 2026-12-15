import { describe, it, expect } from "vitest";
import { PREVIEW_ROWS } from "@/web/expedition-check/settings-preview";
import { isNotable } from "@/web/expedition-check/rune-display";

// The settings cards render these rows, so they have to contain every
// situation a card is meant to teach; otherwise a mode could look identical
// to its neighbour in the picker.
describe("PREVIEW_ROWS", () => {
  const gilded = (r: (typeof PREVIEW_ROWS)[number]) =>
    r.row.runes.filter((x) => x.carriesForward);

  it("has a gilded great rune", () => {
    expect(
      PREVIEW_ROWS.some((r) => gilded(r).some((x) => x.rating === "great")),
    ).toBe(true);
  });

  it("has a gilded trap beside a second gilded rune in the same row", () => {
    expect(
      PREVIEW_ROWS.some(
        (r) => gilded(r).some((x) => x.rating === "trap") && gilded(r).length >= 2,
      ),
    ).toBe(true);
  });

  it("has a notable rune that is not gilded", () => {
    expect(
      PREVIEW_ROWS.some((r) =>
        r.row.runes.some((x) => isNotable(x) && !x.carriesForward),
      ),
    ).toBe(true);
  });

  it("has three distinct prices, so By rank differs visibly from Plain", () => {
    expect(new Set(PREVIEW_ROWS.map((r) => r.row.priceText)).size).toBe(3);
  });
});
