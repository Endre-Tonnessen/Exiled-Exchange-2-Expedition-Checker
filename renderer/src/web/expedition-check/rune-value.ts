// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Loading the two rune data files, and turning a rune id into a verdict.
//
// Both files live in `public/data/expedition/` and are fetched at runtime
// rather than bundled - see that directory's README.md. For the ratings file
// that placement is the point: it is opinion, explicitly meant to be edited,
// and bundling it would put it out of the user's reach in an installed build.

import {
  resolveRecipe,
  type CombinationTable,
  type Combination,
} from "./rune-identity";

/**
 * How good a rune is to PROPAGATE. Note that "unrated" is its own state, not a
 * synonym for "neutral": neutral is a claim that the rune is harmless, unrated
 * means nobody has judged it and the UI should say so. Most runes are unrated
 * on purpose - see the ratings file's own notes.
 */
export type RuneRating = "great" | "good" | "neutral" | "poor" | "unrated";

export interface RuneRatingEntry {
  id: string;
  rating: Exclude<RuneRating, "unrated">;
  /** Separate from the rating, because a rune can pay well and still kill you (Oath). */
  dangerous?: boolean;
  why?: string;
  source?: string;
  confidence?: string;
}

export interface RuneRatingsFile {
  runes: RuneRatingEntry[];
}

export interface RuneVerdict {
  rating: RuneRating;
  dangerous: boolean;
  why: string | null;
}

const UNRATED: RuneVerdict = { rating: "unrated", dangerous: false, why: null };

/**
 * A rune's propagation verdict. A rune with no entry reports "unrated" rather
 * than defaulting to anything - a wrong rating here would send you
 * after a bad rune, which is worse than saying nothing.
 */
export function runeVerdict(
  ratings: RuneRatingsFile | null,
  runeId: string | null,
): RuneVerdict {
  if (!runeId || !ratings) return UNRATED;
  const entry = ratings.runes.find((r) => r.id === runeId);
  if (!entry) return UNRATED;
  return { rating: entry.rating, dangerous: entry.dangerous ?? false, why: entry.why ?? null };
}

let combinationsPromise: Promise<CombinationTable> | null = null;
let ratingsPromise: Promise<RuneRatingsFile> | null = null;

async function fetchJson<T>(path: string, fallback: T, label: string): Promise<T> {
  try {
    const resp = await fetch(`${import.meta.env.BASE_URL}${path}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return (await resp.json()) as T;
  } catch (e) {
    // Degrade rather than throw: without these files every rune simply reports
    // as unknown/unrated, which is a usable (if useless) state. Throwing here
    // would take the whole widget down, including the reward pricing, which
    // still works from the parsed name alone.
    console.error(`[tonna-expedition] Failed to load ${label} - runes will show as unresolved.`, e);
    return fallback;
  }
}

/** The poe2db recipe table: reward name -> ordered rune list. Fetched once. */
export function loadCombinationTable(): Promise<CombinationTable> {
  combinationsPromise ??= fetchJson<CombinationTable>(
    "data/expedition/rune-combinations.json",
    { combinations: [] },
    "rune-combinations.json",
  );
  return combinationsPromise;
}

/** The propagation ratings. Fetched once. */
export function loadRuneRatings(): Promise<RuneRatingsFile> {
  ratingsPromise ??= fetchJson<RuneRatingsFile>(
    "data/expedition/rune-ratings.json",
    { runes: [] },
    "rune-ratings.json",
  );
  return ratingsPromise;
}

export interface ResolvedRune {
  index: number;
  /** Always a recipe rune from resolveRowRunes: an ambiguous or unmatched row returns no
   * runes at all (name-first), so null is not produced; the type keeps it for callers
   * that build a rune of their own. */
  runeId: string | null;
  rating: RuneRating;
  dangerous: boolean;
  why: string | null;
  /** this slot propagates to every later encounter in the chain; null when
   * vision did not settle it (no detection, or the panel's rows disagree). Null is "unknown", never "not gilded". */
  carriesForward: boolean | null;
  /** the rune's own frame colour, as detected - independent of the cage */
  tier: "none" | "gold" | "purple" | "blue";
}

/** What resolveRowRunes needs of a detected strip: how many cells, and their frames. */
export interface RowStrip {
  cells: Array<{ tier: ResolvedRune["tier"] }>;
}

/** Per rune slot, one answer for the whole panel (main's gilded-columns.ts). */
export type GildedColumns = readonly (boolean | null)[];

/**
 * The gilded columns, or none when the detected cells do not line up with the recipes.
 *
 * Columns are counted from the first cell the detector found. If it missed the first cell of
 * every row (seen on darkened and shrunk captures, not on a real one so far), each answer
 * would land one rune off, and a wrong "propagates" is worse than an unknown one. The named
 * recipes know how many cells a row has, so most named rows must have been detected with
 * exactly that many (or, for a name with several recipes, with as many as one of them).
 * The cost, measured 2026-12-26: four 1280-wide captures whose rows really are misread by a
 * cell show "not read" although their columns were right.
 * Rows whose text matches no recipe are left out, so columns shifted in most rows pass when
 * those rows are the unnamed ones. Counting them as disagreement was tried: it withheld 11
 * more right answers, and one misread name would blank a two-row panel.
 */
export function trustedColumns(
  table: CombinationTable,
  rows: Array<{ text: string; strip: RowStrip | null }>,
  columns: GildedColumns,
): GildedColumns {
  let agree = 0;
  let checked = 0;
  for (const { text, strip } of rows) {
    if (!strip || strip.cells.length === 0) continue;
    const found = resolveRecipe(table, text);
    if (found.status === "no-match") continue;
    const recipes = found.status === "resolved" ? [found.recipe] : found.candidates;
    checked++;
    if (recipes.some((c) => c.runes.length === strip.cells.length)) agree++;
  }
  return agree > checked / 2 ? columns : [];
}

/**
 * Names every rune of the recipe the reward text selects, and attaches its verdict.
 *
 * Name-first: the TEXT picks the recipe (resolveRecipe), so names show whenever
 * the text resolves, with or without vision. The strip only contributes its cell count,
 * as a tie-break between recipes the text cannot separate, and the frame colours when
 * that count equals the recipe's.
 *
 * Gilding is not the row's own: the game marks a slot per Remnant, so `gildedColumns`
 * holds for every row, including one whose strip was missed or miscounted.
 *
 * Lists EVERY slot, not just the gilded one: a player can see the cage perfectly
 * well themselves, what they cannot do at a glance is name the rune inside it.
 * An ambiguous or unmatched text gives no runes at all, never a guess.
 */
export function resolveRowRunes(
  table: CombinationTable,
  ratings: RuneRatingsFile | null,
  rewardText: string,
  strip: RowStrip | null,
  gildedColumns: GildedColumns,
): ResolvedRune[] {
  const cells = strip?.cells ?? [];
  const found = resolveRecipe(table, rewardText, cells.length > 0 ? cells.length : undefined);
  if (found.status !== "resolved") return [];
  const slots = found.recipe.runes;
  const aligned = cells.length === slots.length;
  return slots.map((runeId, index) => {
    const verdict = runeVerdict(ratings, runeId);
    return {
      index,
      runeId,
      rating: verdict.rating,
      dangerous: verdict.dangerous,
      why: verdict.why,
      carriesForward: gildedColumns[index] ?? null,
      tier: aligned ? cells[index].tier : "none",
    };
  });
}

/**
 * The widget's per-row entry point, kept pure so "off means off" is testable:
 * with `trackRunes` unset nothing is resolved and the table is not touched.
 * `table` is null while the data is still loading.
 */
export function runesForRewardRow(
  trackRunes: boolean,
  table: CombinationTable | null,
  ratings: RuneRatingsFile | null,
  rewardText: string,
  strip: RowStrip | null,
  gildedColumns: GildedColumns,
): ResolvedRune[] {
  if (!trackRunes || !table) return [];
  return resolveRowRunes(table, ratings, rewardText, strip, gildedColumns);
}

export type { CombinationTable, Combination };
