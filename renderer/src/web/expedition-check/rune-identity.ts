// Naming the rune in a given cell of a Combinations row, from the reward text
// alone - no image work at all.
//
// The trick this file exists for: the panel never names the runes it shows, but
// the reward it grants is the name of a specific recipe, and each recipe has a
// FIXED rune order. So "Skill Level 20: Skyfall" plus "the 3rd cell is the caged
// one" identifies that rune exactly - a plain string lookup against a scraped
// table, reusing reward text this widget already OCRs for pricing. No new
// capture region, no sprite library, no per-pixel matching.
//
// Why this and not image matching: measured over three full-panel fixtures in
// ocr-playground (52 labelled cells), name+position resolved 37 correctly while
// a dHash perceptual match managed 3. These glyphs are thin line art about 30px
// across, and reducing that to a 9x8 hash grid does not survive a 1px shift -
// crops of the SAME rune from the SAME image hashed 26-37 bits apart. So the
// table leads; pixels are not currently used for identity at all.
//
// It does not cover every row. A generic currency reward ("3x Chaos Orb") is
// produced by many different recipes, so the lookup stays unresolved - and
// reports that explicitly rather than guessing. A wrong rune label is worse than
// an absent one, because it actively misleads a pick.
//
// Ported from ocr-playground/combo-logic.js. It lives in the renderer rather
// than in main/src/vision deliberately: it needs the OCR text, which the
// renderer already receives, and it needs no pixels. Keeping it here means the
// vision layer never has to wait for OCR, so the two layers stay independent -
// see EXPEDITION_RUNE_PORT_PLAN.md.

import { distance } from "fastest-levenshtein";

export interface Combination {
  name: string;
  level: number | null;
  quantity?: number;
  runes: string[];
}

export interface CombinationTable {
  combinations: Combination[];
}

export interface NormalizedRowText {
  /** lowercased, punctuation-stripped - the actual match key */
  key: string;
  level: number | null;
  quantity: number | null;
  /** human-readable remainder, for display and debugging */
  cleaned: string;
}

/**
 * "Skill Level 20: Skyfall"  -> { key: "skyfall",      level: 20,   quantity: null, cleaned: "Skyfall" }
 * "Support: Healing Runes"   -> { key: "healingrunes", level: null, quantity: null, cleaned: "Healing Runes" }
 * "3x Chaos Orb"             -> { key: "chaosorb",     level: null, quantity: 3,    cleaned: "Chaos Orb" }
 *
 * Deliberately NOT reusing parsing.ts's `normalize`: that one is tuned to
 * produce a good *price-lookup* key and strips aggressively (leading noise
 * tokens, trailing stack counts). Here the level and quantity are needed as
 * separate fields, because both narrow which recipe a row is.
 */
export function normalizeComboRowText(raw: string): NormalizedRowText {
  const s0 = raw || "";
  const colonIdx = s0.lastIndexOf(":");
  const prefix = colonIdx !== -1 ? s0.slice(0, colonIdx) : "";
  let rest = colonIdx !== -1 ? s0.slice(colonIdx + 1) : s0;

  let level: number | null = null;
  const suffixMatch = rest.match(/\(Level\s*(\d+)\)/i);
  if (suffixMatch) {
    level = Number(suffixMatch[1]);
    rest = rest.replace(suffixMatch[0], "");
  }
  const prefixMatch = prefix.match(/Level\s*(\d+)/i);
  if (level === null && prefixMatch) level = Number(prefixMatch[1]);

  // Currency/item rewards carry a leading quantity ("3x Chaos Orb", never a
  // colon-prefixed skill/support row) - strip it into its own field rather than
  // leaving it entangled in the fuzzy-matched name. By the time real OCR text
  // reaches here it has already been through WindowsOcr.ts's
  // normalizeQuantityPrefix, so this normally sees clean digits rather than the
  // "IX"/"IOX" misreads.
  let quantity: number | null = null;
  // `\s?` before the x: "3 x Divine Orb" is a real 3 (the price path reads it;
  // the start-anchored `(\d+)x` lost it, KNOWN_DISAGREEMENTS in parse-corpus).
  const qtyMatch = rest.match(/^\s*(\d+)\s?x\s+/i);
  // A LONE vertical stroke before the x ("lx", "Ix", "|x") is read as a 1: the
  // generic wreck rule below would drop it and report no count at all, and a
  // missing count is what leaves "1x Chaos Orb" ambiguous with 2x/3x. Only the 1
  // is inferred: the lookalikes of other digits (O, D, Q) are guesses.
  // A quote mark ("'x") is NOT in the set, though it looks like the thinnest 1:
  // the one capture that has it (RH 1280 test01, "'x Regal Orb") is truly the
  // 3x recipe (earth, arcane, tidal), and reading it as 1 named the 1x runes.
  // It is dropped like any other wreck, so the name survives and the count stays
  // unknown (replay measurement 2026-12-10: textWrong 1 with it, 0 without).
  const loneOne = rest.match(/^\s*[lI|]\s?x\s+/);
  if (qtyMatch) {
    quantity = Number(qtyMatch[1]);
    rest = rest.slice(qtyMatch[0].length);
  } else if (loneOne) {
    quantity = 1;
    rest = rest.slice(loneOne[0].length);
  } else {
    // Sometimes the quantity marker comes back mangled past repair - "DIX
    // Warding Rune of Bodyguards" for "1x ...", observed on a real capture.
    // Losing the count is survivable (it only ever narrows a lookup), but
    // letting the wreckage stay glued to the front loses the NAME too, and the
    // name is what identifies every rune in the row. So drop a leading token
    // that can only be a quantity marker: at most three digit-lookalike
    // characters followed by an x. Deliberately narrow - a real reward name has
    // never started that way, whereas dropping any short first token would turn
    // "Perfect Chaos Orb" into the genuinely different "Chaos Orb" recipe.
    const garbled = rest.match(/^\s*[0-9IOlD|Q'‘’`]{1,3}[xX]\s+/);
    if (garbled) rest = rest.slice(garbled[0].length);
  }

  const cleaned = rest.trim();
  const key = cleaned.toLowerCase().replace(/[^a-z0-9]/g, "");
  return { key, level, quantity, cleaned };
}

/** 1 edit under 8 chars, 2 otherwise - the tolerance the source table's own project used. */
export function isFewCharsAway(a: string, b: string): boolean {
  const budget = Math.max(a.length, b.length) < 8 ? 1 : 2;
  return distance(a, b) <= budget;
}

export type CombinationLookup =
  | {
      status: "resolved";
      rune: string;
      cleaned: string;
      level: number | null;
      quantity: number | null;
      candidates: Combination[];
    }
  | {
      status: "ambiguous" | "no-match" | "bad-index";
      rune?: undefined;
      cleaned: string;
      level: number | null;
      quantity: number | null;
      candidates: Combination[];
    };

/**
 * Resolves the rune at `cellIndex` of a row whose reward text is `rawRowText`
 * and which shows `cellCount` runes.
 *
 * Never guesses. Narrows candidates by cell count, then name (exact, then
 * fuzzy), then level, then quantity - and reports "resolved" only when every
 * surviving candidate agrees on the rune at that index. Anything else comes back
 * as "ambiguous" / "no-match" / "bad-index" for the caller to render as unknown.
 */
export function lookupCombination(
  table: CombinationTable,
  rawRowText: string,
  cellCount: number,
  cellIndex: number,
): CombinationLookup {
  const { key, level, quantity, cleaned } = normalizeComboRowText(rawRowText);
  const sameCount = table.combinations.filter((c) => c.runes.length === cellCount);
  const withKey = sameCount.map((c) => ({ c, key: normalizeComboRowText(c.name).key }));

  let pool = withKey.filter((e) => e.key === key).map((e) => e.c);
  if (pool.length === 0) {
    pool = withKey.filter((e) => isFewCharsAway(e.key, key)).map((e) => e.c);
  }
  if (pool.length === 0) {
    return { status: "no-match", cleaned, level, quantity, candidates: [] };
  }

  if (level !== null) {
    const byLevel = pool.filter((c) => c.level === level);
    if (byLevel.length > 0) pool = byLevel;
  }
  // Same name + same cell count can still be two different real recipes,
  // distinguished only by quantity (e.g. "Arcanist's Etcher" 2x vs 4x both have
  // 2 runes, but different ones). Only narrows when it actually narrows to
  // something: a table with no quantity data for this name leaves the pool
  // untouched rather than filtering everything away.
  if (quantity !== null) {
    const byQuantity = pool.filter((c) => c.quantity === quantity);
    if (byQuantity.length > 0) pool = byQuantity;
  }

  if (cellIndex < 0 || cellIndex >= cellCount) {
    return { status: "bad-index", cleaned, level, quantity, candidates: pool };
  }

  const runesAtIndex = new Set(pool.map((c) => c.runes[cellIndex]));
  if (runesAtIndex.size === 1) {
    return {
      status: "resolved",
      rune: [...runesAtIndex][0],
      cleaned,
      level,
      quantity,
      candidates: pool,
    };
  }
  return { status: "ambiguous", cleaned, level, quantity, candidates: pool };
}

// ---------------------------------------------------------------------------
// resolveRecipe: which recipe does this reward text mean, WITHOUT the cell count.
//
// lookupCombination above needs the vision layer's cell count to even start, so
// one wrong count loses the whole row. The replay measured the text alone
// settling most rows (FINDINGS D11: 16/16/7 counts), so the count is demoted to
// an optional tie-break that can only split candidates, never override a unique
// text answer.
// ---------------------------------------------------------------------------

export type RecipeLookup =
  | { status: "resolved"; recipe: Combination; cleaned: string }
  | {
      status: "ambiguous";
      /** What still separates the candidates, in the order checked. */
      reason: "level" | "quantity" | "name";
      candidates: Combination[];
      cleaned: string;
    }
  | { status: "no-match"; cleaned: string };

/**
 * The level a recipe is for. Gem recipes ("Uncut Skill Gem (Level 19)") keep the
 * level in the NAME with `level: 0` in the table, so comparing `c.level` alone
 * never told levels 18, 19 and 20 apart (FINDINGS R29).
 */
function recipeLevel(c: Combination): number | null {
  return normalizeComboRowText(c.name).level ?? c.level;
}

/**
 * Fuzzy name match that refuses names whose digits differ. Within the 1-edit
 * budget of a short name, "Rune 1" and "Rune 2" are one substitution apart, and
 * a digit is exactly the part of a name that must not be guessed (the same rule
 * EA's matcher uses).
 */
function isFuzzyNameMatch(a: string, b: string): boolean {
  return a.replace(/\D/g, "") === b.replace(/\D/g, "") && isFewCharsAway(a, b);
}

// Normalised name of each recipe, computed once per table: resolveRecipe runs per row.
const recipeKeyCache = new WeakMap<CombinationTable, { c: Combination; key: string }[]>();
function keyedRecipes(table: CombinationTable) {
  let k = recipeKeyCache.get(table);
  if (!k) {
    k = table.combinations.map((c) => ({ c, key: normalizeComboRowText(c.name).key }));
    recipeKeyCache.set(table, k);
  }
  return k;
}

function ambiguityReason(pool: Combination[]): "level" | "quantity" | "name" {
  if (new Set(pool.map(recipeLevel)).size > 1) return "level";
  if (new Set(pool.map((c) => c.quantity)).size > 1) return "quantity";
  return "name";
}

/**
 * Resolves a reward text to the recipe it names. Never guesses: narrows by name
 * (exact, then fuzzy with the digit guard), then level, then quantity, and says
 * "resolved" only when exactly one recipe is left.
 *
 * `countHint` (the vision layer's cell count) is applied last and only splits
 * candidates whose rune counts differ - "Skill: Rain of Blades" is a 3-rune
 * level-0 recipe or a 6-rune level-20 one and the text does not say which. It is
 * ignored when it would leave nothing, and it never touches a unique answer, so
 * a wrong count cannot turn a text-certain row into a wrong one.
 */
export function resolveRecipe(
  table: CombinationTable,
  rawRowText: string,
  countHint?: number,
): RecipeLookup {
  const { key, level, quantity, cleaned } = normalizeComboRowText(rawRowText);
  const all = keyedRecipes(table);

  let pool = all.filter((e) => e.key === key).map((e) => e.c);
  if (pool.length === 0) {
    pool = all.filter((e) => isFuzzyNameMatch(e.key, key)).map((e) => e.c);
  }
  if (pool.length === 0) return { status: "no-match", cleaned };

  // A fuzzy pool can span different NAMES. Narrowing it by level, quantity or
  // count could then leave one survivor and call it resolved although the name
  // itself was a coin flip ("Foo" vs "Fob"), so say "name" before any filter.
  if (new Set(pool.map((c) => normalizeComboRowText(c.name).key)).size > 1) {
    return { status: "ambiguous", reason: "name", candidates: pool, cleaned };
  }

  if (level !== null) {
    const byLevel = pool.filter((c) => recipeLevel(c) === level);
    if (byLevel.length > 0) pool = byLevel;
  }
  if (quantity !== null) {
    const byQuantity = pool.filter((c) => c.quantity === quantity);
    if (byQuantity.length > 0) pool = byQuantity;
  }
  if (pool.length > 1 && countHint !== undefined) {
    const byCount = pool.filter((c) => c.runes.length === countHint);
    if (byCount.length > 0) pool = byCount;
  }

  if (pool.length === 1) return { status: "resolved", recipe: pool[0], cleaned };
  return { status: "ambiguous", reason: ambiguityReason(pool), candidates: pool, cleaned };
}
