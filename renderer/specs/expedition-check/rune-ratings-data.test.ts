// Guards the shipped ratings file (public/data/expedition/rune-ratings.json), which is the
// Default preset. It is hand-edited opinion, so nothing else checks it: a misspelt rune or
// group would silently show as Neutral.
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { KNOWN_RUNES } from "../../scripts/rune-ids.mjs";
import { RUNE_GROUPS, toGroup } from "@/web/expedition-check/rune-groups";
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

// Presets keep the ids they were made with, so an id we ever shipped must lead somewhere. Only
// ever add to this list: a new rune at the end, never a change to what is there.
const EVER_SHIPPED = (
  "adaptive arcane bait bloodletting bond celestial cold cyclonic death earth electrocuting fire life lightning momentum moon oath " +
  "opulent power prismatic protective rage rebirth sky soul stone tempest tidal time toxic vision volcanic ward wisdom"
).split(" ");
/** Runes GGG took out of the game: their choices are kept, unused. */
const REMOVED: string[] = [];

/** Every group a preset may have been saved with. Only ever add to this list too. */
const GROUPS_EVER_SHIPPED = "great good risky poor avoid neutral".split(" ");

test("no preset loses a rating to a renamed group", () => {
  expect(
    GROUPS_EVER_SHIPPED.filter((group) => toGroup(group) === null),
    "Renamed a group? Add the old name to RENAMED_GROUPS in rune-groups.ts.",
  ).toEqual([]);
  expect(
    RUNE_GROUPS.filter((group) => !GROUPS_EVER_SHIPPED.includes(group)),
  ).toEqual([]);
});

describe("no preset loses a rune to an update", () => {
  test("every id we ever shipped exists, is renamed or was removed", () => {
    const lost = EVER_SHIPPED.filter(
      (id) =>
        !KNOWN_RUNES.has(id) &&
        !Object.keys(ratings.renamed ?? {}).includes(id) &&
        !REMOVED.includes(id),
    );
    expect(
      lost,
      'Renamed by GGG? Add it to "renamed" in rune-ratings.json. Gone? Add it to REMOVED.',
    ).toEqual([]);
  });

  test("every current rune is on the list", () => {
    expect([...KNOWN_RUNES].filter((id) => !EVER_SHIPPED.includes(id))).toEqual(
      [],
    );
  });
});
