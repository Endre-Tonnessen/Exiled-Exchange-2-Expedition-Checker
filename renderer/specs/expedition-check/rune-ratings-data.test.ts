// Guards the shipped ratings file (public/data/expedition/rune-ratings.json),
// REVIEW Tier 1 #8. The file is hand-edited opinion, so nothing else checks it: a
// misspelt rune id would silently never match (the rune would report "unrated"),
// and a misspelt rating would sort and colour wrongly.
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(__dirname, "../../public/data/expedition");
const ratings = JSON.parse(readFileSync(resolve(dir, "rune-ratings.json"), "utf8"));
const table = JSON.parse(readFileSync(resolve(dir, "rune-combinations.json"), "utf8"));

// Same set as RuneRating in rune-value.ts, minus "unrated", which is the absence
// of an entry and must never be written into the file.
const VALID_RATINGS = ["great", "good", "neutral", "poor"];

const knownRunes = new Set<string>(
  table.combinations.flatMap((c: { runes: string[] }) => c.runes),
);

describe("shipped rune-ratings.json", () => {
  test("every rated id is a rune that appears in the recipe table", () => {
    const unknown = ratings.runes
      .map((r: { id: string }) => r.id)
      .filter((id: string) => !knownRunes.has(id));
    expect(unknown).toEqual([]);
  });

  test("every rating value is one of the valid ratings", () => {
    const bad = ratings.runes.filter(
      (r: { rating: string }) => !VALID_RATINGS.includes(r.rating),
    );
    expect(bad).toEqual([]);
  });

  // Owner, 2026-12-27: Power on top with Opulent; Oath pays well but is the one marked dangerous.
  test("the ratings and the danger mark are the owner's choice", () => {
    const ids = (keep: (r: { rating: string; dangerous?: boolean }) => boolean) =>
      ratings.runes.filter(keep).map((r: { id: string }) => r.id).sort();
    expect(ids((r) => r.rating === "great")).toEqual(["opulent", "power"]);
    expect(ids((r) => r.rating === "good")).toEqual(["bond", "death", "oath", "rebirth", "soul", "time"]);
    expect(ids((r) => r.rating === "poor")).toEqual(["life", "wisdom"]);
    expect(ids((r) => r.dangerous === true)).toEqual(["oath"]);
  });

  test("no rune is rated twice (runeVerdict would silently use the first)", () => {
    const ids: string[] = ratings.runes.map((r: { id: string }) => r.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes).toEqual([]);
  });

  test("the legend lists exactly the valid ratings", () => {
    expect(Object.keys(ratings.ratings).sort()).toEqual([...VALID_RATINGS].sort());
  });

  test("the recipe table's rune set is non-trivial, so the checks above can fail", () => {
    expect(knownRunes.size).toBeGreaterThan(10);
  });
});
