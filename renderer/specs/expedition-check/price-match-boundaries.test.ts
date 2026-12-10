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

  it("skips fuzzy matching below 6 characters", () => {
    const small = buildPriceIndex([entry("abcde")]);
    // 1 edit in 5 = 0.8 would be rejected on score alone, so this only pins the
    // outcome; the gate itself is FUZZY_MIN_LENGTH in price-match.ts.
    expect(resolvePrice("abcdz", small)).toBeNull();
  });

  it("reaches the fuzzy stage at 6 characters, where one edit scores 0.833 and is rejected", () => {
    const six = buildPriceIndex([entry("abcdef")]);
    // 1 edit in 6 = 0.833 < 0.84: rejected. Pinned so the short end stays strict.
    expect(resolvePrice("abcdez", six)).toBeNull();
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

  it("picks the shortest key when several share the prefix", () => {
    const idx = buildPriceIndex([
      entry("Farrul's Rune of the Hunt"),
      entry("Farrul's Rune of Grace"),
      entry("Farrul's Rune of the Hunt Extended"),
    ]);
    const r = resolvePrice("farrul s rune", idx);
    expect(r?.matchedKey).toBe("farrul s rune of grace");
  });

  it("picks the shortest key regardless of insertion order", () => {
    const entries = [entry("Farrul's Rune of Grace"), entry("Farrul's Rune of the Hunt")];
    const forward = resolvePrice("farrul s rune", buildPriceIndex(entries));
    const backward = resolvePrice("farrul s rune", buildPriceIndex([...entries].reverse()));
    expect(forward?.matchedKey).toBe(backward?.matchedKey);
  });

  it("prefers an exact key over a longer key that shares it as a prefix", () => {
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

  it("runs the prefix stage on the folded form, from 10 characters", () => {
    const r = resolvePrice("bl00dlust", idx); // 9 chars: under the prefix floor
    // 9 chars folds to "bloodlust"; no prefix stage (9 < 10); fuzzy then finds the rune key?
    // length gap is 5, so it must be null. Pinned: short folded prefixes do not resolve.
    expect(r).toBeNull();
    const longer = resolvePrice("bl00dlust ru", idx); // 12 chars -> "bloodlust ru"
    expect(longer?.matchedKey).toBe("bloodlust rune");
  });
});
