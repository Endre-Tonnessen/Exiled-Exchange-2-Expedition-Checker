// Guards the shipped ratings file (public/data/expedition/rune-ratings.json), which is the
// Default preset. It is hand-edited opinion, so nothing else checks it: a misspelt rune or
// group would silently show as Neutral.
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { KNOWN_RUNES } from "../../scripts/rune-ids.mjs";
import { RUNE_GROUPS } from "@/web/expedition-check/rune-groups";
import type { RuneRatingsFile } from "@/web/expedition-check/rune-value";

const ratings: RuneRatingsFile & { groups: Record<string, string> } =
  JSON.parse(
    readFileSync(
      resolve(__dirname, "../../public/data/expedition/rune-ratings.json"),
      "utf8",
    ),
  );
const ids = ratings.runes.map((r) => r.id);

describe("shipped rune-ratings.json", () => {
  test("every rated rune exists", () => {
    expect(ids.filter((id) => !KNOWN_RUNES.has(id))).toEqual([]);
  });

  test("no rune is rated twice (the second would be ignored)", () => {
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  test("every group is a real one, and the file explains each", () => {
    expect(ratings.runes.filter((r) => !RUNE_GROUPS.includes(r.group))).toEqual(
      [],
    );
    expect(Object.keys(ratings.groups)).toEqual([...RUNE_GROUPS]);
  });

  // Owner, 2026-12-29. A change here is a change of Default: only the owner makes one.
  test("the groups are the owner's choice", () => {
    const rated = (group: string) =>
      ratings.runes
        .filter((r) => r.group === group)
        .map((r) => r.id)
        .sort();
    expect(rated("great")).toEqual(["opulent", "power"]);
    expect(rated("good")).toEqual(["bond", "death", "rebirth", "soul", "time"]);
    expect(rated("risky")).toEqual(["oath"]);
    expect(rated("poor")).toEqual(["bloodletting", "toxic"]);
    expect(rated("avoid")).toEqual([]);
  });

  test("every rating says why and where from", () => {
    expect(
      ratings.runes.filter((r) => !r.why || !r.source || !r.confidence),
    ).toEqual([]);
  });

  test("a renamed rune leads from an id that is gone straight to one that exists", () => {
    for (const [old, now] of Object.entries(ratings.renamed ?? {})) {
      expect(KNOWN_RUNES.has(old), old).toBe(false);
      expect(KNOWN_RUNES.has(now), now).toBe(true);
    }
  });
});
