// Ported from ocr-playground/tests/combo-logic.test.mjs, which is where this
// logic was developed and where every case below first earned its place. Two
// groups were dropped rather than ported: the direct levenshtein tests (this
// version uses the `fastest-levenshtein` dependency the renderer already has,
// so the distance function itself is not ours to test) and the
// normalizeQuantityPrefix tests (that fix lives in main/src/vision/WindowsOcr.ts
// and is applied to the reward text before it ever reaches here).

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  normalizeComboRowText,
  isFewCharsAway,
  resolveRecipe,
  type Combination,
  type CombinationTable,
} from "@/web/expedition-check/rune-identity";
import { runeVerdict, moreUrgent } from "@/web/expedition-check/rune-value";

const realTable: CombinationTable = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL("../../public/data/expedition/rune-combinations.json", import.meta.url),
    ),
    "utf8",
  ),
);

describe("normalizeComboRowText", () => {
  it("strips a 'Skill Level N:' prefix and keeps the level", () => {
    expect(normalizeComboRowText("Skill Level 20: Skyfall")).toEqual({
      key: "skyfall",
      level: 20,
      quantity: null,
      cleaned: "Skyfall",
    });
  });

  it("strips a 'Support:' prefix with no level", () => {
    expect(normalizeComboRowText("Support: Healing Runes")).toEqual({
      key: "healingrunes",
      level: null,
      quantity: null,
      cleaned: "Healing Runes",
    });
  });

  it("reads a '(Level N)' suffix (poe2db's own format) instead of a prefix", () => {
    const result = normalizeComboRowText("Skyfall (Level 20)");
    expect(result.level).toBe(20);
    expect(result.key).toBe("skyfall");
  });

  it("punctuation and case never affect the key", () => {
    expect(normalizeComboRowText("Rain of Blades").key).toBe(
      normalizeComboRowText("RAIN-OF-BLADES!!").key,
    );
  });

  it("no colon at all just normalises the whole string", () => {
    expect(normalizeComboRowText("Chaos Orb")).toEqual({
      key: "chaosorb",
      level: null,
      quantity: null,
      cleaned: "Chaos Orb",
    });
  });

  it("parses a leading quantity into its own field, not left in the name", () => {
    expect(normalizeComboRowText("3x Chaos Orb")).toEqual({
      key: "chaosorb",
      level: null,
      quantity: 3,
      cleaned: "Chaos Orb",
    });
    // Two-digit quantities graded whole, not just on `quantity`: the playground's
    // version checked the full shape here and the port narrowed it, which left
    // nothing proving that the SECOND digit gets stripped off the name too.
    expect(normalizeComboRowText("10x Exalted Orb")).toEqual({
      key: "exaltedorb",
      level: null,
      quantity: 10,
      cleaned: "Exalted Orb",
    });
  });

  it("drops a quantity marker mangled past repair so the name still resolves", () => {
    // Real capture: "1x Warding Rune of Bodyguards" came back as "DIX ...",
    // which WindowsOcr's normalizeQuantityPrefix cannot repair. The count is
    // lost (null) but the name survives, and the name is what identifies the
    // row's runes.
    expect(normalizeComboRowText("DIX Warding Rune of Bodyguards")).toEqual({
      key: "wardingruneofbodyguards",
      level: null,
      quantity: null,
      cleaned: "Warding Rune of Bodyguards",
    });
  });

  it("never mistakes a real name for a garbled quantity marker", () => {
    // "Perfect Chaos Orb" and "Chaos Orb" are DIFFERENT recipes, so dropping a
    // leading word here would resolve to the wrong runes entirely.
    expect(normalizeComboRowText("1x Perfect Chaos Orb").cleaned).toBe("Perfect Chaos Orb");
    expect(normalizeComboRowText("Perfect Chaos Orb").cleaned).toBe("Perfect Chaos Orb");
  });

  it("doesn't throw on empty or undefined input", () => {
    const empty = { key: "", level: null, quantity: null, cleaned: "" };
    expect(normalizeComboRowText("")).toEqual(empty);
    expect(normalizeComboRowText(undefined as unknown as string)).toEqual(empty);
  });
});

describe("isFewCharsAway", () => {
  it("tolerates only 1 edit on a short name (<8 chars)", () => {
    expect(isFewCharsAway("skyfal", "skyfall")).toBe(true); // 1 edit
    expect(isFewCharsAway("skyfl", "skyfall")).toBe(false); // 2 edits
  });

  it("tolerates 2 edits but not 3 on a longer name", () => {
    expect(isFewCharsAway("pr0tect1ve", "protective")).toBe(true); // 2 substitutions
    expect(isFewCharsAway("pr0t3ct1ve", "protective")).toBe(false); // 3
  });
});

describe("normalizeComboRowText - quantity lookalikes (rune side only)", () => {
  it("reads a lone 'l', 'I' or '|' before the x as quantity 1", () => {
    // The old garbled-marker branch dropped it and reported quantity null.
    for (const raw of ["lx Chaos Orb", "Ix Chaos Orb", "|x Chaos Orb"]) {
      const n = normalizeComboRowText(raw);
      expect(n.quantity, raw).toBe(1);
      expect(n.key, raw).toBe("chaosorb");
    }
  });

  it("does NOT read \"'x\" as 1: the name survives, the count stays unknown", () => {
    // Measured: RH 1280 test01 \"'x Regal Orb\" is really the 3x recipe. The
    // brief's plan listed \"'x\" as a 1; the replay (textWrong 1) refuted it.
    const n = normalizeComboRowText("'x Regal Orb");
    expect(n.quantity).toBeNull();
    expect(n.key).toBe("regalorb");
  });

  it("reads a space before the x ('3 x Divine Orb') as a real quantity", () => {
    const n = normalizeComboRowText("3 x Divine Orb");
    expect(n.quantity).toBe(3);
    expect(n.cleaned).toBe("Divine Orb");
  });

  it("still drops a multi-character wreck without inventing a count", () => {
    expect(normalizeComboRowText("DIX Warding Rune of Bodyguards").quantity).toBeNull();
  });
});

describe("resolveRecipe - synthetic table", () => {
  const table: CombinationTable = {
    combinations: [
      { name: "Skyfall", level: 20, runes: ["a", "b", "c", "d", "e", "f"] },
      { name: "Skyfall", level: 0, runes: ["g", "h", "i"] },
      { name: "Chaos Orb", level: 0, quantity: 1, runes: ["a", "b", "c"] },
      { name: "Chaos Orb", level: 0, quantity: 2, runes: ["a", "b", "c", "d"] },
      { name: "Gem (Level 19)", level: 0, runes: ["p", "q"] },
      { name: "Gem (Level 20)", level: 0, runes: ["r", "s"] },
      { name: "Gem (Level 18)", level: 0, runes: ["t", "u"] },
      { name: "Rune 1", level: null, runes: ["v"] },
      { name: "Rune 2", level: null, runes: ["w"] },
    ],
  };

  it("resolves 'Uncut Skill Gem (Level 19)' to the level-19 entry, not 18 or 20", () => {
    const r = resolveRecipe(table, "Gem (Level 19)");
    expect(r.status).toBe("resolved");
    if (r.status === "resolved") expect(r.recipe.runes).toEqual(["p", "q"]);
    const real = resolveRecipe(realTable, "Uncut Skill Gem (Level 19)");
    expect(real.status).toBe("resolved");
    if (real.status === "resolved") expect(real.recipe.name).toBe("Uncut Skill Gem (Level 19)");
  });

  it("fuzzy matching refuses names whose digits differ", () => {
    // Without the guard "rune 1" -> "rune 2" is one substitution, inside the
    // short-name budget, and resolves to the wrong recipe.
    expect(resolveRecipe(table, "Rune 3").status).toBe("no-match");
    expect(resolveRecipe(table, "Rune 1").status).toBe("resolved");
    // A letter typo (no digits involved) still resolves.
    expect(resolveRecipe(table, "Skill Level 20: Skyfal").status).toBe("resolved");
  });

  it("is ambiguous/level without a hint, and the hint splits it by cell count", () => {
    const r = resolveRecipe(table, "Skill: Skyfall");
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") {
      expect(r.reason).toBe("level");
      expect(r.candidates).toHaveLength(2);
    }
    for (const [hint, first] of [[3, "g"], [6, "a"]] as const) {
      const h = resolveRecipe(table, "Skill: Skyfall", hint);
      expect(h.status).toBe("resolved");
      if (h.status === "resolved") expect(h.recipe.runes[0]).toBe(first);
    }
  });

  it("reports ambiguous/quantity when only the count of items differs", () => {
    const r = resolveRecipe(table, "Chaos Orb");
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") expect(r.reason).toBe("quantity");
  });

  it("countHint never overrides a unique text answer", () => {
    const r = resolveRecipe(table, "Skill Level 20: Skyfall", 3); // 6-rune recipe
    expect(r.status).toBe("resolved");
    if (r.status === "resolved") expect(r.recipe.runes).toHaveLength(6);
    // And a hint that matches nothing leaves the ambiguity as it was.
    expect(resolveRecipe(table, "Skill: Skyfall", 9).status).toBe("ambiguous");
  });

  it("a fuzzy pool spanning two names is ambiguous/name, even if a level would single one out", () => {
    const t: CombinationTable = {
      combinations: [
        { name: "Foo", level: 20, runes: ["a", "b"] },
        { name: "Foo", level: 0, runes: ["a"] },
        { name: "Fob", level: 0, runes: ["c", "d"] },
      ],
    };
    // "Fox" is one edit from both names; level 20 would leave only Foo.
    const r = resolveRecipe(t, "Skill Level 20: Fox", 2);
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") {
      expect(r.reason).toBe("name");
      expect(r.candidates).toHaveLength(3);
    }
  });

  it("reports no-match for an unknown name", () => {
    expect(resolveRecipe(table, "Totally Unknown Reward").status).toBe("no-match");
  });
});

describe("resolveRecipe - against the real shipped table", () => {
  const all = realTable.combinations;

  // The text the widget would see for a recipe: poe2db names carry no "Nx", the
  // reward row does for items.
  const rowTextFor = (c: Combination) =>
    c.quantity && !/^\d+x\s/i.test(c.name) ? `${c.quantity}x ${c.name}` : c.name;

  it("every recipe name resolves to itself, or is ambiguous and says why", () => {
    let alone = 0;
    for (const c of all) {
      const r = resolveRecipe(realTable, c.name);
      expect(r.status, c.name).not.toBe("no-match");
      if (r.status === "resolved") {
        expect(r.recipe, c.name).toBe(c);
        alone++;
      } else if (r.status === "ambiguous") {
        // Same name at two levels/quantities cannot be told apart from the name.
        expect(r.candidates, c.name).toContain(c);
        expect(["level", "quantity"], c.name).toContain(r.reason);
      }
    }
    // Pins the measured split so a table refresh is noticed, not the policy.
    expect(all.length).toBe(322);
    expect(alone).toBeGreaterThan(200);
  });

  it("with the row's quantity and its cell count every recipe resolves to itself", () => {
    const failures: string[] = [];
    for (const c of all) {
      const r = resolveRecipe(realTable, rowTextFor(c), c.runes.length);
      if (r.status !== "resolved" || r.recipe !== c) failures.push(`${rowTextFor(c)} (${c.runes.length})`);
    }
    expect(failures).toEqual([]);
  });

  it("'Skill: Rain of Blades' is ambiguous/level, and resolves with countHint 3 or 6", () => {
    const r = resolveRecipe(realTable, "Skill: Rain of Blades");
    expect(r.status).toBe("ambiguous");
    if (r.status === "ambiguous") expect(r.reason).toBe("level");
    for (const n of [3, 6]) {
      const h = resolveRecipe(realTable, "Skill: Rain of Blades", n);
      expect(h.status).toBe("resolved");
      if (h.status === "resolved") expect(h.recipe.runes).toHaveLength(n);
    }
  });

  it("no recipe name resolves to a DIFFERENT recipe through one edit (Stone/Storm)", () => {
    // Deletions plus substitutions with the characters OCR actually confuses
    // (and the n/r/m/e letters that separate stone from storm). A variant that
    // IS another recipe's name is skipped: that is a real name, not a typo.
    const keys = new Set(all.map((c) => normalizeComboRowText(c.name).key));
    const names = [...new Map(all.map((c) => [c.name, c])).values()];
    // Letters only: a digit substitution changes the name's digits, which the
    // digit guard refuses outright, so it would pass without testing anything.
    const subs = "nrme";
    const bad: string[] = [];
    for (const c of names) {
      const base = normalizeComboRowText(c.name).cleaned;
      const variants = new Set<string>();
      for (let i = 0; i < base.length; i++) {
        variants.add(base.slice(0, i) + base.slice(i + 1));
        for (const ch of subs) variants.add(base.slice(0, i) + ch + base.slice(i + 1));
      }
      for (const v of variants) {
        if (keys.has(normalizeComboRowText(v).key)) continue;
        const r = resolveRecipe(realTable, v);
        const key = normalizeComboRowText(c.name).key;
        if (r.status === "resolved" && normalizeComboRowText(r.recipe.name).key !== key)
          bad.push(`${v} -> ${r.recipe.name}`);
      }
    }
    expect(bad).toEqual([]);
    // ~5s alone, longer under a loaded full run: ~36k fuzzy scans of the table.
  }, 60_000);
});

describe("runeVerdict", () => {
  const ratings = {
    runes: [
      { id: "opulent", rating: "great" as const, why: "rarity on every later encounter" },
      { id: "oath", rating: "trap" as const, why: "extra waves that drop no loot" },
    ],
  };

  it("returns the recorded rating and reason", () => {
    expect(runeVerdict(ratings, "oath")).toEqual({
      rating: "trap",
      why: "extra waves that drop no loot",
    });
  });

  it("reports unrated - never neutral - for a rune with no entry", () => {
    // The distinction matters: neutral is a claim that the rune is harmless,
    // unrated means nobody has judged it. Defaulting to neutral would quietly
    // imply a recommendation nobody made.
    expect(runeVerdict(ratings, "bond")).toEqual({ rating: "unrated", why: null });
  });

  it("reports unrated for an unidentified rune or a missing ratings file", () => {
    expect(runeVerdict(ratings, null).rating).toBe("unrated");
    expect(runeVerdict(null, "opulent").rating).toBe("unrated");
  });

  it("ranks a trap as more urgent than a great rune", () => {
    // A trap you are about to take matters more than a good rune you might miss.
    expect(moreUrgent("trap", "great")).toBe(true);
    expect(moreUrgent("unrated", "poor")).toBe(false);
  });
});

// Ported from the removed lookupCombination tests: what they pinned (a first real
// end-to-end result, and the '1x' single-item recipes that used to stay ambiguous)
// is still true of the recipe the text selects. Rune ids and table size are
// checked in rune-combinations-data.test.ts.
describe("resolveRecipe - pinned real-table cases", () => {
  const runesOf = (text: string, hint?: number) => {
    const r = resolveRecipe(realTable, text, hint);
    return r.status === "resolved" ? r.recipe.runes : r.status;
  };

  it("'Skill Level 20: Rain of Blades' is the 6-rune recipe ending in rage, from text alone", () => {
    const r = runesOf("Skill Level 20: Rain of Blades");
    expect(Array.isArray(r) && r).toHaveLength(6);
    expect((r as string[])[5]).toBe("rage");
  });

  it("the level-0 variant of the same name is the 3-rune one", () => {
    const r = runesOf("Rain of Blades", 3) as string[];
    expect(r).toHaveLength(3);
    expect(r[0]).toBe("arcane");
  });

  it("a '1x' row resolves to the single-item recipe, '2x' to the quantity-2 one", () => {
    expect((runesOf("1x Regal Orb", 2) as string[])[0]).toBe("adaptive");
    expect((runesOf("1x Orb of Transmutation", 2) as string[])[0]).toBe("tempest");
    expect((runesOf("2x Regal Orb", 2) as string[])[0]).toBe("cyclonic");
  });

  it("rows without a quantity resolve as before", () => {
    expect((runesOf("5x Random Currency", 5) as string[])[0]).toBe("adaptive");
  });
});

// FINDINGS R60: the panel's border art, read as a short token after the name.
describe("resolveRecipe - junk after the name", () => {
  const table = {
    combinations: [
      { name: "Healing Runes", level: null, runes: ["life", "ward"] },
      { name: "Rune of Recovery", level: 0, quantity: 1, runes: ["death", "tidal"] },
    ],
  };
  const name = (text: string) => {
    const r = resolveRecipe(table, text);
    return r.status === "resolved" ? r.recipe.name : r.status;
  };

  it("is ignored when the whole text matches nothing", () => {
    expect(name("lx Rune of Recovery r:")).toBe("Rune of Recovery");
    expect(name("1x Rune of Recovery \u0007 )")).toBe("Rune of Recovery");
    expect(name("Support: Healing Runes r:")).toBe("Healing Runes");
  });

  it("a digit is part of the name: another item, not junk", () => {
    expect(name("1x Rune of Recovery 25")).toBe("no-match");
  });

  it("what is left must be the exact name: a cut-off 'Unique Body Armour' is not a Unique Bow", () => {
    const uniques = { combinations: [{ name: "Unique Bow", level: null, runes: ["sky"] }] };
    expect(resolveRecipe(uniques, "1x Unique Body A").status).toBe("no-match");
  });

  it("a longer word is never dropped", () => {
    expect(name("1x Rune of Recovery Shard")).toBe("no-match");
  });
});
