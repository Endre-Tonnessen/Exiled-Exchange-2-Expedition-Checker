// Boundary tests for buildPriceIndex / resolvePrice (REVIEW Tier 1 #2). The
// sibling price-match.test.ts covers typo recovery; this file pins the numeric
// edges (0.84 reject line, 0.92 "exact" line, the prefix length floor) and the
// tie rules, so a threshold change shows up as a failing test, not a silent
// shift in which rows get a price.
//
// Keys are synthetic on purpose: a score of exactly 0.84 or 0.92 needs a key whose
// length makes the edit count land on the line (25 chars: 4 edits = 0.84, 2 = 0.92).
import { describe, it, expect } from "vitest";
import {
  buildPriceIndex,
  resolvePrice,
  type FlatPriceEntry,
} from "@/web/expedition-check/price-match";

function entry(name: string, variant?: string): FlatPriceEntry {
  return { name, variant, primaryValue: 1, detailsId: name } as FlatPriceEntry;
}

// 25 letters, no digits (digit folding stays out of the way), no shared prefix with
// any edited copy of itself that is long enough to hit the prefix stage.
const KEY25 = "abcdefghijklmnopqrstuvwxy";

/** Replaces the characters at `positions` with 'Z' (same length, so distance == count). */
function substitute(text: string, positions: number[]): string {
  return [...text].map((c, i) => (positions.includes(i) ? "Z" : c)).join("").toLowerCase();
}

describe("buildPriceIndex", () => {
  it("keys by the normalized name, with the variant appended", () => {
    const index = buildPriceIndex([entry("Uncut Skill Gem", "Level 12")]);
    expect([...index.byName.keys()]).toEqual(["uncut skill gem level 12"]);
  });

  it("turns punctuation into a space in the key (Gemcutter's -> \"gemcutter s\")", () => {
    const index = buildPriceIndex([entry("Gemcutter's Prism")]);
    expect(index.byName.has("gemcutter s prism")).toBe(true);
  });

  it("lets the later entry win when two entries share a key", () => {
    const a = { ...entry("Regal Orb"), primaryValue: 1 };
    const b = { ...entry("regal orb"), primaryValue: 2 };
    const index = buildPriceIndex([a, b]);
    expect(index.byName.size).toBe(1);
    expect(index.byName.get("regal orb")?.primaryValue).toBe(2);
  });

  it("buckets keys by length", () => {
    const index = buildPriceIndex([entry("Aaa"), entry("Bbb"), entry("Cccc")]);
    expect(index.keysByLength.get(3)).toEqual(["aaa", "bbb"]);
    expect(index.keysByLength.get(4)).toEqual(["cccc"]);
  });
});

describe("resolvePrice fuzzy thresholds", () => {
  const index = buildPriceIndex([entry(KEY25)]);

  it("rejects a match scoring exactly 0.84 (4 edits in 25)", () => {
    // Pinned: the comparison is strict (score > 0.84), so the line itself is out.
    expect(resolvePrice(substitute(KEY25, [2, 8, 14, 20]), index)).toBeNull();
  });

  it("rejects a match clearly below 0.84 (5 edits in 25 = 0.80)", () => {
    expect(resolvePrice(substitute(KEY25, [1, 6, 11, 16, 21]), index)).toBeNull();
  });

  it("accepts 3 edits in 25 (0.88) but does not call it exact", () => {
    const r = resolvePrice(substitute(KEY25, [2, 10, 20]), index);
    expect(r?.matchedKey).toBe(KEY25);
    expect(r?.exact).toBe(false);
  });

  it("calls a match scoring exactly 0.92 exact (2 edits in 25)", () => {
    // Pinned: the exact flag is score >= 0.92, so the line itself counts.
    const r = resolvePrice(substitute(KEY25, [4, 17]), index);
    expect(r?.matchedKey).toBe(KEY25);
    expect(r?.exact).toBe(true);
  });

  it("calls a single edit exact", () => {
    const r = resolvePrice(substitute(KEY25, [12]), index);
    expect(r?.exact).toBe(true);
  });

  // The FUZZY_MIN_LENGTH gate (6) is unobservable at the 0.84 threshold: a 1-edit
  // match needs at least 7 characters to pass (1 - 1/7 = 0.857), so any lookup the
  // gate would stop is rejected on score anyway. These pin the score outcome only.
  it("rejects 1 edit in 5 characters (0.80) on score", () => {
    const small = buildPriceIndex([entry("abcde")]);
    expect(resolvePrice("abcdz", small)).toBeNull();
  });

  it("rejects 1 edit in 6 characters (0.833) on score", () => {
    const six = buildPriceIndex([entry("abcdef")]);
    expect(resolvePrice("abcdez", six)).toBeNull();
  });

  it("accepts 1 edit in 7 characters (0.857), the shortest fuzzy match that can pass", () => {
    const seven = buildPriceIndex([entry("abcdefg")]);
    expect(resolvePrice("abcdefz", seven)?.matchedKey).toBe("abcdefg");
  });

  it("only looks at keys within 3 characters of the lookup's length", () => {
    const longKey = "abcdefghijklmnopqrstuvwxyz abcdef"; // 33 chars
    const idx = buildPriceIndex([entry(longKey)]);
    // The "Z" breaks the prefix match, so only fuzzy can resolve these.
    const lookup = "abcdefghijklmnopqrstuvwxyZ abc"; // 30 chars, gap 3 -> in range
    expect(resolvePrice(lookup, idx)?.matchedKey).toBe(longKey);
    const farther = "abcdefghijklmnopqrstuvwxyZ ab"; // 29 chars, gap 4 -> bucket skipped
    expect(resolvePrice(farther, idx)).toBeNull();
  });
});

describe("resolvePrice prefix stage", () => {
  it("matches a 10-character prefix of a longer key, flagged exact", () => {
    const idx = buildPriceIndex([entry("Farrul's Rune of the Hunt")]);
    const r = resolvePrice("farrul s r", idx); // 10 chars
    expect(r?.matchedKey).toBe("farrul s rune of the hunt");
    expect(r?.exact).toBe(true);
  });

  it("does not prefix-match below 10 characters (and the length gap rules out fuzzy)", () => {
    const idx = buildPriceIndex([entry("Farrul's Rune of the Hunt")]);
    expect(resolvePrice("farrul s", idx)).toBeNull(); // 8 chars
  });

  // R31: this used to pick the shortest key with exact:true, so a truncated read
  // got a confident price for a different, shorter item. An ambiguous prefix now
  // gives no prefix answer (no price beats a wrong price); fuzzy then runs and,
  // with this much length gap, finds nothing.
  it("gives no answer when several keys share the prefix (R31)", () => {
    const idx = buildPriceIndex([
      entry("Farrul's Rune of the Hunt"),
      entry("Farrul's Rune of Grace"),
      entry("Farrul's Rune of the Hunt Extended"),
    ]);
    expect(resolvePrice("farrul s rune", idx)).toBeNull();
  });

  it("an ambiguous prefix is null regardless of insertion order (R31)", () => {
    const entries = [entry("Farrul's Rune of Grace"), entry("Farrul's Rune of the Hunt")];
    expect(resolvePrice("farrul s rune", buildPriceIndex(entries))).toBeNull();
    expect(resolvePrice("farrul s rune", buildPriceIndex([...entries].reverse()))).toBeNull();
  });

  it("still matches a prefix that only one key has, even if other keys share a shorter one (R31)", () => {
    const idx = buildPriceIndex([
      entry("Farrul's Rune of the Hunt"),
      entry("Farrul's Rune of Grace"),
    ]);
    const r = resolvePrice("farrul s rune of t", idx);
    expect(r?.matchedKey).toBe("farrul s rune of the hunt");
    expect(r?.exact).toBe(true);
  });

  // R31 follow-up: with the prefix stage ambiguous, fuzzy sees both keys at the
  // same score (2 edits in 22 = 0.909); insertion order must not pick the price.
  it("a fuzzy tie between two different keys gives no answer, in either order", () => {
    const grace = entry("Farrul's Rune of Grace");
    const grave = entry("Farrul's Rune of Grave");
    expect(resolvePrice("farrul s rune of gra", buildPriceIndex([grace, grave]))).toBeNull();
    expect(resolvePrice("farrul s rune of gra", buildPriceIndex([grave, grace]))).toBeNull();
  });

  it("a strictly better fuzzy match still beats a worse one", () => {
    const idx = buildPriceIndex([entry("Farrul's Rune of Grace"), entry("Farrul's Rune of Grave")]);
    expect(resolvePrice("farrul s rune of grac", idx)?.matchedKey).toBe("farrul s rune of grace");
  });

  it("an ambiguous prefix falls through to fuzzy, which may still find the key (R31)", () => {
    // 2 keys share "abcdefghijklm"; the lookup is also 1 edit from the shorter key.
    const idx = buildPriceIndex([entry("abcdefghijklmn"), entry("abcdefghijklmnopqrstuvwx")]);
    const r = resolvePrice("abcdefghijklm", idx);
    expect(r?.matchedKey).toBe("abcdefghijklmn");
  });

  it("returns the top-level exact hit even when a longer key shares it as a prefix", () => {
    const idx = buildPriceIndex([entry("Regal Orb Fragment Stack"), entry("Regal Orb Fragment")]);
    expect(resolvePrice("regal orb fragment", idx)?.matchedKey).toBe("regal orb fragment");
  });
});

describe("resolvePrice digit fold", () => {
  const idx = buildPriceIndex([entry("Regal Orb"), entry("Bloodlust Rune")]);

  it("folds 1 -> l, 0 -> o, 5 -> s, 8 -> b to reach an exact key, flagged exact", () => {
    const r = resolvePrice("rega1 orb", idx);
    expect(r?.matchedKey).toBe("regal orb");
    expect(r?.exact).toBe(true);
    expect(resolvePrice("1oodlust rune".replace("1", "8"), idx)?.matchedKey).toBe(
      "bloodlust rune",
    );
    expect(resolvePrice("bl00dlust rune", idx)?.matchedKey).toBe("bloodlust rune");
  });

  it("an exact key containing a digit wins before any folding", () => {
    const withDigit = buildPriceIndex([entry("Rune 5"), entry("Rune s")]);
    expect(resolvePrice("rune 5", withDigit)?.matchedKey).toBe("rune 5");
  });

  it("folds only the four mapped digits; others are left for fuzzy", () => {
    // '3' is not in the fold map, so it stays and costs one edit (1/9 -> 0.89), which
    // is above 0.84 but not exact.
    const r = resolvePrice("regal or3", idx);
    expect(r?.matchedKey).toBe("regal orb");
    expect(r?.exact).toBe(false);
  });

  it("a 9-character folded lookup is under the prefix floor and resolves to nothing", () => {
    // "bl00dlust" folds to "bloodlust" (9 chars): no prefix stage, and the length gap
    // to "bloodlust rune" (5) rules out fuzzy.
    expect(resolvePrice("bl00dlust", idx)).toBeNull();
  });

  it("runs the prefix stage on the folded form once it reaches 10 characters", () => {
    // "bl00dlust ru" folds to "bloodlust ru" (12 chars), a prefix of "bloodlust rune".
    expect(resolvePrice("bl00dlust ru", idx)?.matchedKey).toBe("bloodlust rune");
  });
});
