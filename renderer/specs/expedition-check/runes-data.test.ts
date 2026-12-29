// The shipped rune data: public/data/expedition/runes.json (the game's text, by script),
// rune-texts.json (our wording, by hand) and the symbols. The files are kept apart so a
// refresh can't overwrite hand work, so these tests are what holds them together.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { KNOWN_RUNES } from "../../scripts/rune-ids.mjs";
import { isWebp } from "../../scripts/update-runes.mjs";

interface Texts<T> {
  normal: T;
  power: T;
}
type GameText = Texts<string[] | null>;
interface Wording extends Texts<string> {
  colour: "gold" | "purple" | "blue" | null;
  for: GameText;
}

const publicDir = resolve(__dirname, "../../public");
const load = (name: string) =>
  JSON.parse(readFileSync(resolve(publicDir, "data/expedition", name), "utf8"));

const facts: {
  source: string;
  fetchedUtc: string;
  runes: Array<GameText & { id: string }>;
} = load("runes.json");
const wordings: Record<string, Wording> = load("rune-texts.json").runes;
const recipes: Array<{ runes: string[] }> = load(
  "rune-combinations.json",
).combinations;

const all = [...KNOWN_RUNES].sort();
const game = (id: string) => facts.runes.find((r) => r.id === id)!;

describe("every list of runes is the same", () => {
  it("runes.json", () => expect(facts.runes.map((r) => r.id)).toEqual(all));
  it("rune-texts.json", () => expect(Object.keys(wordings)).toEqual(all));
  it("the recipes", () => {
    expect([...new Set(recipes.flatMap((c) => c.runes))].sort()).toEqual(all);
  });
  it("the symbols, except Bait's, which poe2db doesn't have", () => {
    const dir = resolve(publicDir, "images/expedition/runes");
    const files = readdirSync(dir).sort();
    expect(files).toEqual(
      all.filter((id) => id !== "bait").map((id) => `${id}.webp`),
    );
    for (const f of files)
      expect(isWebp(readFileSync(resolve(dir, f))), f).toBe(true);
  });
});

it("runes.json says where it came from and when", () => {
  expect(facts.source).toMatch(/^https:\/\/poe2db\.tw\//);
  expect(new Date(facts.fetchedUtc).getTime()).not.toBeNaN();
});

// Numbers from another poe2db page, where the rune's own text only names the effect.
const NUMBERS_ELSEWHERE: Record<string, string[]> = {
  soul: ["6", "2"], // https://poe2db.tw/us/Union_of_Souls
};

describe("our wording", () => {
  it.each(all)("%s: written from the text the game has now", (id) => {
    const { normal, power } = game(id);
    expect(
      wordings[id].for,
      `The game's text for "${id}" changed. Reread our wording in rune-texts.json, then copy the new text into "for".`,
    ).toEqual({ normal, power });
  });

  // Each text against its own side, so swapped numbers fail too.
  it.each(all)("%s: only numbers the game's text has", (id) => {
    for (const side of ["normal", "power"] as const) {
      // "260% ..., up from 190%": the one wording that names the normal number as well.
      const text = wordings[id][side].replace(/, up from \d+%/, "");
      expect(text.trim()).not.toBe("");
      const known = [
        ...(game(id)[side]?.join("\n").match(/\d+/g) ?? []),
        ...(NUMBERS_ELSEWHERE[id] ?? []),
      ];
      for (const n of text.match(/\d+/g) ?? [])
        expect(known, text).toContain(n);
    }
  });

  // Power is the Power rune itself, and nothing is known about Bait.
  it("says there is no difference exactly where the game lists none", () => {
    const rest = all.filter((id) => id !== "power" && id !== "bait");
    const same = (id: string) =>
      JSON.stringify(game(id).normal) === JSON.stringify(game(id).power);
    expect(
      rest.filter((id) => wordings[id].power === "No difference listed."),
    ).toEqual(rest.filter(same));
  });

  // As on the reward panel; poe2db shows Opulent in blue.
  it("has the symbol's colour", () => {
    const of = (colour: Wording["colour"]) =>
      all.filter((id) => wordings[id].colour === colour);
    expect(of("gold")).toEqual(["opulent"]);
    expect(of("purple")).toEqual([
      "bond",
      "death",
      "life",
      "oath",
      "power",
      "soul",
      "time",
    ]);
    expect(of(null)).toEqual(["bait"]);
    expect(of("blue")).toHaveLength(all.length - 9);
  });
});
