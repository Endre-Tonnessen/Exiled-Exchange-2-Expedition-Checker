// scripts/update-runes.mjs against the real page (saved 2026-12-29, hover links removed, cut
// shortly after the last rune so the page's footer still follows it).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { KNOWN_RUNES } from "../../scripts/rune-ids.mjs";
import { fromFileArg } from "../../scripts/update-rune-combinations.mjs";
import {
  checkRunes,
  diffRunes,
  isWebp,
  parseMonsterRunes,
  type RuneFact,
} from "../../scripts/update-runes.mjs";

const page = readFileSync(
  resolve(__dirname, "../fixtures/expedition/monster-runes.html"),
  "utf8",
);
const byId = (html: string) =>
  Object.fromEntries(parseMonsterRunes(html).map((r) => [r.id, r]));
const runes = parseMonsterRunes(page);
const rune = byId(page);

/** A test that edits the page must fail when the edit no longer hits anything. */
function edit(from: string | RegExp, to: string) {
  const out = page.replace(from, to);
  expect(out).not.toBe(page);
  return out;
}

describe("parseMonsterRunes", () => {
  it("finds every rune once, sorted, and nothing else", () => {
    expect(runes.map((r) => r.id)).toEqual([...KNOWN_RUNES].sort());
    expect(checkRunes(runes)).toEqual([]);
  });

  it("reads both texts line by line, game stats without a sentence included", () => {
    expect(rune.fire.normal).toEqual([
      "Fire Rune",
      "Monsters gain:",
      "Extra Fire Damage",
      "Gain 10% of Damage as Extra Fire Damage",
    ]);
    expect(rune.fire.power).toContain(
      "Gain 20% of Damage as Extra Fire Damage",
    );
    expect(rune.ward.power).toContain(
      "maximum life % to gain as total ward [70]",
    );
    expect(rune.tidal.power).toEqual([
      "Tidal Rune",
      "Remnant gains:",
      "Conjures Tidal Waves",
    ]);
  });

  it("leaves no markup and none of the text about other mechanics", () => {
    for (const line of runes.flatMap((r) => [
      ...(r.normal ?? []),
      ...(r.power ?? []),
    ])) {
      expect(line).not.toMatch(
        /[<>{}]|&\w+;|^\s|\s$|^$|Player:|Normal:|Power:|Wikis|Edit/,
      );
    }
  });

  it("reads the symbol's address", () => {
    expect(rune.rage.symbol).toBe(
      "https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Expedition/Remnant/RemnantRuneEnrage.webp",
    );
  });

  // The page's two faults. Both must also pass once poe2db corrects them.
  it("the card headed Gasp is Volcanic, as its text says", () => {
    expect(rune.volcanic.normal).toContain(
      "Gain 15% of Damage as Extra Fire Damage",
    );
    expect(byId(edit('ms-2">Gasp<', 'ms-2">Volcanic<')).volcanic).toEqual(
      rune.volcanic,
    );
  });

  it("Bait, listed with Power's text and symbol, gets neither", () => {
    expect(rune.bait).toEqual({
      id: "bait",
      symbol: null,
      normal: null,
      power: null,
    });
    expect(rune.power.normal).toContain("Empowered");
  });

  it("a corrected Bait card is read like any other", () => {
    const at = page.indexOf('ms-2">Bait<');
    const start = page.lastIndexOf("<img", at);
    const fixed =
      page.slice(0, start) +
      page
        .slice(start)
        .replaceAll("Power Rune", "Bait Rune")
        .replace(/RareRunePower/g, "RuneBait");
    const found = parseMonsterRunes(fixed);
    expect(found.find((r) => r.id === "bait")).toMatchObject({
      symbol: expect.stringContaining("RemnantRuneBait.webp"),
      normal: expect.arrayContaining(["Bait Rune"]),
    });
    expect(checkRunes(found)).toEqual([]);
  });

  it("throws when the section is gone", () => {
    expect(() => parseMonsterRunes("<html></html>")).toThrow(/MonsterRunes/);
  });
});

describe("a changed page is refused, naming the rune", () => {
  const without = (id: string, more: Partial<RuneFact>[] = []) => [
    ...runes.filter((r) => r.id !== id),
    ...more.map((m) => ({ ...rune[id], ...m })),
  ];
  it.each([
    ["a missing rune", without("oath"), /oath.*missing/],
    ["an unknown rune", without("oath", [{}, { id: "nova" }]), /nova.*unknown/],
    ["a rune listed twice", without("oath", [{}, {}]), /oath.*twice/],
    [
      "no normal text",
      without("oath", [{ normal: null }]),
      /oath.*normal text/,
    ],
    [
      "an empty Power text",
      without("oath", [{ power: [] }]),
      /oath.*Power text/,
    ],
    [
      "no text at all, for another rune than Bait",
      without("oath", [{ normal: null, power: null, symbol: null }]),
      /oath/,
    ],
    ["no symbol", without("oath", [{ symbol: null }]), /oath.*symbol/],
    [
      "a symbol from elsewhere",
      without("oath", [{ symbol: "https://example.com/x.webp" }]),
      /oath.*symbol/,
    ],
  ])("%s", (_, list, problem) => {
    expect(checkRunes(list as RuneFact[]).join("\n")).toMatch(problem);
  });

  it("symbols swapped between two runes", () => {
    const swapped = runes.map((r) =>
      r.id === "fire"
        ? { ...r, symbol: rune.cold.symbol }
        : r.id === "cold"
          ? { ...r, symbol: rune.fire.symbol }
          : r,
    );
    expect(checkRunes(swapped)).toHaveLength(2);
  });

  it.each([
    ["another rune's Power text", { power: rune.bond.power }],
    ["a text with only a title", { normal: ["Oath Rune"] }],
    [
      "a neighbouring part of the card",
      { power: [...rune.oath.power!, "Player:"] },
    ],
  ])("%s", (_, more) => {
    expect(checkRunes(without("oath", [more])).join("\n")).toMatch(/^oath: /);
  });

  it("a renamed text label", () => {
    expect(
      checkRunes(parseMonsterRunes(edit(/Power: </g, "Empowered: <"))).length,
    ).toBeGreaterThan(30);
  });
});

describe("diffRunes", () => {
  it("lists added, removed and changed runes, and which lines changed", () => {
    const old = [rune.oath, rune.fire];
    const fresh = [{ ...rune.fire, power: ["Gain 25%"] }, rune.bond];
    const { added, removed, changed } = diffRunes(old, fresh);
    expect(added).toEqual(["bond"]);
    expect(removed).toEqual(["oath"]);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatch(
      /^fire\b[\s\S]*Power[\s\S]*- Gain 20% of Damage[\s\S]*\+ Gain 25%/,
    );
  });
  it("is empty for the same runes", () => {
    expect(diffRunes(runes, runes)).toEqual({
      added: [],
      removed: [],
      changed: [],
    });
  });
});

it("isWebp tells an image from an error page", () => {
  expect(isWebp(Buffer.from("RIFF\x10\0\0\0WEBPVP8 ", "latin1"))).toBe(true);
  expect(isWebp(Buffer.from("<html>not found</html>"))).toBe(false);
  expect(isWebp(Buffer.alloc(0))).toBe(false);
});

it("--from-file without a path is refused, not read as a live run", () => {
  expect(fromFileArg(["--dry-run"])).toBeNull();
  expect(fromFileArg(["--from-file", "page.html"])).toBe("page.html");
  expect(() => fromFileArg(["--from-file"])).toThrow(/path/);
  expect(() => fromFileArg(["--from-file", "--dry-run"])).toThrow(/path/);
});
