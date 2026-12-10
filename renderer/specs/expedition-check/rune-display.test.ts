import { describe, it, expect } from "vitest";
import {
  markerClass,
  rowHighlights,
  runeClass,
  runeTitle,
  runesToShow,
} from "@/web/expedition-check/rune-display";
import type { ResolvedRune } from "@/web/expedition-check/rune-value";

const rune = (
  index: number,
  runeId: string | null,
  rating: ResolvedRune["rating"],
  carriesForward: boolean | null,
): ResolvedRune => ({ index, runeId, rating, why: null, carriesForward, tier: "none" });

describe("rowHighlights", () => {
  it("a gilded trap is listed before a gilded great rune", () => {
    const r = rowHighlights([rune(0, "a", "great", true), rune(1, "b", "trap", true)]);
    expect(r.map((x) => x.runeId)).toEqual(["b", "a"]);
  });

  it("with nothing gilded, the trap beats the great rune", () => {
    const r = rowHighlights([rune(0, "a", "great", false), rune(1, "b", "trap", false)]);
    expect(r.map((x) => x.runeId)).toEqual(["b"]);
  });

  it("an unrated rune is silent", () => {
    expect(
      rowHighlights([rune(0, "a", "unrated", true), rune(1, "b", "neutral", false)]),
    ).toEqual([]);
  });

  it("null gilding counts as not gilded: a notable rune is dimmed, not alarmed", () => {
    const r = rowHighlights([rune(0, "a", "trap", null), rune(1, "b", "great", null)]);
    expect(r.map((x) => x.runeId)).toEqual(["a"]);
    expect(markerClass(r[0])).toContain("opacity-60");
    expect(markerClass(r[0])).not.toContain("bg-red-800");
  });
});

describe("null gilding never claims to propagate", () => {
  const unknown = [rune(0, "a", "trap", null), rune(1, "b", "unrated", null)];

  it("titles carry no GILDED / propagates text", () => {
    for (const r of unknown) expect(runeTitle(r)).not.toMatch(/GILDED|propagates/);
    expect(runeTitle(rune(0, null, "unrated", null))).not.toMatch(/GILDED|propagates/);
  });

  it("runeClass has no gilded underline", () => {
    for (const r of unknown) expect(runeClass(r)).not.toContain("underline");
  });

  it("caged mode falls back to the full list, all mode lists everything", () => {
    expect(runesToShow(unknown, "caged")).toEqual(unknown);
    expect(runesToShow(unknown, "all")).toEqual(unknown);
  });

  it("titles say the gilding was not read (marker and list share runeTitle, so both modes)", () => {
    for (const r of unknown) expect(runeTitle(r)).toContain("gilding not read");
    expect(runeTitle(rune(0, "a", "trap", false))).not.toContain("gilding not read");
    expect(runeTitle(rune(0, "a", "trap", true))).not.toContain("gilding not read");
  });

  it("a gilded slot still says so", () => {
    expect(runeTitle(rune(0, "a", "trap", true))).toContain("GILDED");
  });
});
