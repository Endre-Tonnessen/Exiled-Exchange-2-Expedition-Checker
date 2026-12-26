// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// One reading of "what quantity, and what name text, is this OCR'd reward row?",
// shared by the price path (parsing.ts `parseLine`) and the rune path
// (rune-identity.ts `normalizeComboRowText`). They used to carry separate
// regexes and disagreed on 14 pinned corpus cases (FINDINGS B5, B6, B7). Each
// side still builds its own key from `rest`: prices `normalize()` it (spaces,
// apostrophe -> space), runes squash it to [a-z0-9] and parse levels.
//
// Works on RAW text (case and punctuation intact): the case of a glued leading
// digit's word is the only evidence that separates a count from a misread
// letter, see GLUED_COUNT below.

// Reverses OCR's letter->digit confusions on the game's stylized font.
export const DIGIT_FOLD_MAP: Record<string, string> = {
  0: "o",
  1: "l",
  5: "s",
  8: "b",
};

// "Nx" quantity marker anywhere in the line, so junk before it is skipped
// ("e l8 n 1x ..."). "6x5" (digit right after) is deliberately excluded so a
// misread stack-count-of-a-stack-count doesn't get parsed as the multiplier.
// `\s*` also covers "3 x Divine Orb". Also matches "6xarcanist..." glued.
const MULTIPLIER_PATTERN = /(?<![A-Za-z0-9])(\d{1,3})\s*[xX](?![0-9])/;

// A LONE vertical stroke before the x ("lx", "Ix", "|x") is read as a 1: the
// generic wreck rule below would drop it and report no count at all, and a
// missing count is what leaves "1x Chaos Orb" ambiguous with 2x/3x. Only the 1
// is inferred: the lookalikes of other digits (O, D, Q) are guesses.
// A quote mark ("'x") is NOT in the set, though it looks like the thinnest 1:
// the one capture that has it (RH 1280 test01, "'x Regal Orb") is truly the
// 3x recipe (earth, arcane, tidal), and reading it as 1 named the 1x runes.
// It is dropped like any other wreck, so the name survives and the count stays
// unknown (replay measurement 2026-12-10: textWrong 1 with it, 0 without).
// Junk tokens may stand in front of it, as for "Nx" above: rune icons read as text gave
// "[_&l lx Craiceann's Rune of Warding" on a real 4K scan (R60). Never a word (3+ letters).
const LONE_ONE = /^(?:(?!\S*\p{L}{3})\S+\s+)*?[lI|]\s?x\s+/u;

// Sometimes the quantity marker comes back mangled past repair - "DIX
// Warding Rune of Bodyguards" for "1x ...", observed on a real capture.
// Losing the count is survivable (it only ever narrows a lookup), but
// letting the wreckage stay glued to the front loses the NAME too, and the
// name is what identifies every rune in the row. So drop a leading token
// that can only be a quantity marker: at most three digit-lookalike
// characters followed by an x. Deliberately narrow - a real reward name has
// never started that way, whereas dropping any short first token would turn
// "Perfect Chaos Orb" into the genuinely different "Chaos Orb" recipe.
const GARBLED_MARKER = /^[0-9IOlD|Q'‘’`]{1,3}[xX]\s+/;

// A quantity glued straight onto the name ("5Exalted Orb", FINDINGS B7) versus
// a letter misread as a digit ("0RB OF ALCHEMY", "8LOODY", "5ulphur", B6).
// Both start with a digit and no space, so the only evidence is case. Names in
// the game are Title Case: a count in front of one is followed by an UPPERCASE
// then a lowercase letter ("5E" + "xalted"). A misread replaces a word's first
// letter, and the rest of that word keeps the word's own case: all caps in a
// shouted row ("0RB"), all lowercase otherwise ("5ulphur"). So Upper+lower
// right after the digit = count; anything else = letter. An all-caps row with a
// real glued count ("5EXALTED ORB") reads as a letter: unprovable, and
// in-game rows are never all caps (that spelling only comes from a third-party
// corpus line).
// A count is 1-999 with no leading 0: a leading 0 is the O misread ("0Rb"), so
// it falls through to the letter fold instead of giving a zero quantity.
const GLUED_COUNT = /^([1-9]\d{0,2})(?=\p{Lu}\p{Ll})/u;

// A first token like "0RB": a fold-set digit followed only by letters.
const GLUED_FOLD = /^([0158])(\p{L}{2,})(?=\s|$)/u;

// Runs of 1-2 char tokens, or digit-bearing tokens without a 3+ letter run - this is the
// junk OCR produces from the recipe-cost icon column bleeding into the crop.
// Also covers the bare "1 " / "I " / "l " prefixes without an x (B5): nothing
// proves those were a count, so they are dropped and the quantity stays unknown.
// The `\s*` is for junk that starts with punctuation, which reads as a space here.
const LEADING_NOISE = /^\s*(?:\S{1,2}\s+|(?!\S*\p{L}{3})\S*\d\S*\s+)+/u;

// The same at the end of a row: the panel's border art, when the region includes it,
// comes back as a last token or two of one or two characters ("... of Recovery r:", R60).
// Never a digit, which is part of the name ("(Level 5)").
const TRAILING_JUNK = /(?:\s+[^\s\p{N}]{1,2})+\s*$/u;

/** For a row that matched nothing as it stands; a real name could end in a short word. */
export function dropTrailingJunk(raw: string): string {
  return raw.replace(TRAILING_JUNK, "");
}

const LEADING_NON_ALPHA = /^[^\p{L}\p{N}]+/u;

export interface SplitRow {
  /** 1 when no count was read */
  quantity: number;
  /** false when no count was read - `quantity` is then the default 1, not evidence */
  explicitQuantity: boolean;
  /** the name text, quantity and junk removed; case and punctuation untouched */
  rest: string;
}

function tidy(s: string): string {
  return s.replace(LEADING_NON_ALPHA, "").trim();
}

export function splitRowQuantity(raw: string): SplitRow {
  const text = (raw || "").replace(/^\s+/, "");

  const marker = text.match(MULTIPLIER_PATTERN);
  if (marker && marker.index !== undefined) {
    const after = text.slice(marker.index + marker[0].length);
    // "Chaos Orb 2x": a marker with no name after it is not a prefix.
    if (/\p{L}/u.test(after)) {
      return {
        quantity: Math.min(parseInt(marker[1], 10), 999),
        explicitQuantity: true,
        rest: tidy(after),
      };
    }
  }

  const loneOne = text.match(LONE_ONE);
  if (loneOne) {
    return {
      quantity: 1,
      explicitQuantity: true,
      rest: tidy(text.slice(loneOne[0].length)),
    };
  }

  const glued = text.match(GLUED_COUNT);
  if (glued) {
    return {
      quantity: Math.min(parseInt(glued[1], 10), 999),
      explicitQuantity: true,
      rest: tidy(text.slice(glued[0].length)),
    };
  }

  let rest = text;
  const garbled = rest.match(GARBLED_MARKER);
  if (garbled) rest = rest.slice(garbled[0].length);

  const fold = rest.match(GLUED_FOLD);
  if (fold) {
    const letter = DIGIT_FOLD_MAP[fold[1]];
    const shouted = fold[2] === fold[2].toUpperCase();
    rest = (shouted ? letter.toUpperCase() : letter) + rest.slice(1);
  }

  // Punctuation reads as a space for noise detection only (same length, so the
  // match slices `rest` itself and its punctuation survives for display).
  const noise = rest.replace(/[^\w\s]/g, " ").match(LEADING_NOISE);
  if (noise) rest = rest.slice(noise[0].length);

  return { quantity: 1, explicitQuantity: false, rest: tidy(rest) };
}
