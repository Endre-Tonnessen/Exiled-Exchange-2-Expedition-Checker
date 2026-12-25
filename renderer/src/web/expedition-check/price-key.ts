// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// If this file is in your repo and you're not Tønna: Hello! Hope you find this useful! Say hello sometime :-)

// OCR'd reward row -> price key -> price.
//
// Apart from uncut gems (see priceKeyForRow), the row is first named from the
// recipe table, then that name is looked up in the price feed exactly. Matching
// the raw text against the feed instead, fuzzy and prefix included, showed other
// items' prices (measured 2026-12-25 over all 299 reward rows): Greater Vision
// Rune, which has no feed entry, took Greater Iron Rune's (R49), and
// Thaumaturgic Flux level 6/7/9 took level 16/17/19's (R50). A recipe name is a
// closed set that refuses guesses (rune-identity.ts); the feed is not, since the
// right item may simply be missing from it.
//
// Nothing here may depend on rune tracking or vision output, which is why
// resolveRecipe gets no cell-count hint: a price must be the same with tracking
// on, off or broken.

import type { FlatPriceEntry } from "@/web/background/Prices";
import { digitFold, normalize, parseLine, resolveGemKey } from "./parsing";
import {
  normalizeComboRowText,
  resolveRecipe,
  type Combination,
  type CombinationTable,
  type RecipeLookup,
} from "./rune-identity";
import { splitRowQuantity } from "./row-text";

export type PriceKey =
  | { status: "recipe"; key: string } // snapped to a recipe name
  | { status: "gem"; key: string } // uncut gem with its level read
  | { status: "text"; key: string } // no recipe (or no table): parsed name, exact only
  | { status: "unpriceable" }; // ambiguous level/name, gem without a level, or unparseable

/** `table` is null until it has loaded, and stays null if loading failed. */
export function priceKeyForRow(
  table: CombinationTable | null,
  rawRowText: string,
): PriceKey {
  const parsed = parseLine(rawRowText);

  // Uncut gems never go through the table: it names skill and spirit levels 19
  // and 20 only, and support gems without a level, while the feed prices every
  // level. Through the table, "Uncut Support Gem (Level 5)" lost its level and
  // "Uncut Skill Gem (Level 18)" its price. Neighbouring levels differ
  // several-fold, so no level on the row means no price (resolveGemKey).
  if (parsed) {
    const gem = resolveGemKey(parsed.name);
    if (gem.isGemRow) {
      return gem.key === null
        ? { status: "unpriceable" }
        : { status: "gem", key: gem.key };
    }
  }

  if (table) {
    let found = resolveRecipe(table, rawRowText);
    if (found.status === "no-match") {
      found = retryDigitsAsLetters(table, rawRowText) ?? found;
    }
    if (found.status !== "no-match") {
      const matches =
        found.status === "resolved" ? [found.recipe] : found.candidates;
      return matchKey(matches, rawRowText);
    }
  }

  return parsed
    ? { status: "text", key: parsed.name }
    : { status: "unpriceable" };
}

// "Orb" is read as "01b" on 1280-wide captures, and the fuzzy match refuses
// names whose digits differ, so those rows lost their price (recorded OCR).
// Reading the digits as letters is safe here: it runs only after a no-match, and
// no recipe name holds a digit once its count and level are split off, so folding
// cannot merge two real names (241 names checked 2026-12-25; simulated misreads
// gave 0 wrong matches with up to one further wrong letter, 9 in about 95,000
// with two). Not in resolveRecipe, which the rune path shares.
function retryDigitsAsLetters(
  table: CombinationTable,
  rawRowText: string,
): RecipeLookup | null {
  const { cleaned, level, quantity } = normalizeComboRowText(rawRowText);
  if (!/[0158]/.test(cleaned)) return null;

  // Rebuilt from the parts so that only the name is folded: the count and the
  // level are real digits.
  const count = quantity === null ? "" : `${quantity}x `;
  const suffix = level === null ? "" : ` (Level ${level})`;
  return resolveRecipe(table, `${count}${digitFold(cleaned)}${suffix}`);
}

const UNCUT_GEM_KEY = /^uncut (skill|spirit|support) gem\b/;

/** The key for the recipe, or the candidates, that a row matched. */
function matchKey(matches: Combination[], rawRowText: string): PriceKey {
  const keys = new Set(matches.map((c) => recipeKey(c.name)));

  // An uncut gem here means OCR damaged "Gem" or the type word, so the gem rule
  // missed the row. The match gives the type only: the level must be the row's,
  // as the recipe's is another level, or none.
  const types = new Set([...keys].map((k) => k.match(UNCUT_GEM_KEY)?.[1]));
  if (!types.has(undefined)) {
    const [type] = types;
    const { level } = normalizeComboRowText(rawRowText);
    return types.size === 1 && level !== null
      ? { status: "gem", key: `uncut ${type} gem level ${level}` }
      : { status: "unpriceable" };
  }

  // Candidates that share a key are one item to the feed, whatever splits them:
  // the 1x Greater Exalted Orb recipe is level 0 and the 3x one level 20.
  const [key] = keys;
  return keys.size === 1
    ? { status: "recipe", key }
    : { status: "unpriceable" };
}

/** The recipe's name in the form the price index is keyed by. */
function recipeKey(name: string): string {
  return normalize(splitRowQuantity(name).rest);
}

/** null value = key held by more than one entry */
export type ExactPriceIndex = Map<string, FlatPriceEntry | null>;

// The index covers every category, so two entries could share a name. Neither
// is then known to be the reward, and the last one inserted must not win.
export function buildExactPriceIndex(
  entries: readonly FlatPriceEntry[],
): ExactPriceIndex {
  const index: ExactPriceIndex = new Map();
  for (const entry of entries) {
    const key = normalize(
      entry.variant ? `${entry.name} ${entry.variant}` : entry.name,
    );
    index.set(key, index.has(key) ? null : entry);
  }
  return index;
}

export function lookupPrice(
  key: PriceKey,
  index: ExactPriceIndex,
): FlatPriceEntry | null {
  if (key.status === "unpriceable") return null;
  return index.get(key.key) ?? null;
}
