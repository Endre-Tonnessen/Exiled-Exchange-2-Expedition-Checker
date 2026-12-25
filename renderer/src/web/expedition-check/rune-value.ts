// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Loading the two rune data files, and turning a rune id into a verdict.
//
// Both files live in `public/data/expedition/` and are fetched at runtime
// rather than bundled - see that directory's README.md. For the ratings file
// that placement is the point: it is opinion, explicitly meant to be edited,
// and bundling it would put it out of the user's reach in an installed build.

import { slotsForStrip } from "./rune-slots";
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
export type RuneRating = "great" | "good" | "neutral" | "poor" | "trap" | "unrated";

export interface RuneRatingEntry {
  id: string;
  rating: Exclude<RuneRating, "unrated">;
  why?: string;
  source?: string;
  confidence?: string;
}

export interface RuneRatingsFile {
  runes: RuneRatingEntry[];
}

export interface RuneVerdict {
  rating: RuneRating;
  why: string | null;
}

const UNRATED: RuneVerdict = { rating: "unrated", why: null };

/**
 * A rune's propagation verdict. A rune with no entry reports "unrated" rather
 * than defaulting to anything - a wrong rating here would tell you to take a
 * trap, which is worse than saying nothing.
 */
export function runeVerdict(
  ratings: RuneRatingsFile | null,
  runeId: string | null,
): RuneVerdict {
  if (!runeId || !ratings) return UNRATED;
  const entry = ratings.runes.find((r) => r.id === runeId);
  if (!entry) return UNRATED;
  return { rating: entry.rating, why: entry.why ?? null };
}

/** Ordering used to pick the most noteworthy rune in a row. Worst first is deliberate: a trap you are about to take matters more than a good rune you might miss. */
const RATING_URGENCY: Record<RuneRating, number> = {
  trap: 0,
  great: 1,
  poor: 2,
  good: 3,
  neutral: 4,
  unrated: 5,
};

export function moreUrgent(a: RuneRating, b: RuneRating): boolean {
  return RATING_URGENCY[a] < RATING_URGENCY[b];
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
  why: string | null;
  /** this slot propagates to every later encounter in the chain; null when
   * vision did not confirm it (no strip, or a strip that could not be read for
   * this recipe's slot count). Null is "unknown", never "not gilded". */
  carriesForward: boolean | null;
  /** the rune's own frame colour, as detected - independent of the cage */
  tier: "none" | "gold" | "purple" | "blue";
}

/** What resolveRowRunes needs of a detected strip: its cells' gilding and frame, and the gold profile. */
export interface RowStrip {
  cells: Array<{ carriesForward: boolean; tier: ResolvedRune["tier"]; x?: number }>;
  /** band height, fraction of the region's height */
  height?: number;
  /** gold column profile over the strip; see rune-slots.ts */
  strip?: { x: number; width: number; goldProfile: number[] };
}

/** Median spacing of the cells' left edges (fraction of the region's width); undefined with fewer than 2 cells with an x. */
function detectedCellPitch(cells: RowStrip["cells"]): number | undefined {
  const xs = cells.map((c) => c.x).filter((x): x is number => x !== undefined);
  if (xs.length < 2) return undefined;
  const gaps = xs.slice(1).map((x, i) => x - xs[i]).sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}

/**
 * Names every rune of the recipe the reward text selects, and attaches its verdict.
 *
 * Name-first: the TEXT picks the recipe (resolveRecipe), so names show whenever
 * the text resolves, with or without vision. The strip only contributes (a) its
 * cell count as a tie-break between recipes the text cannot separate, and (b) the
 * per-slot gilding. When its cell count equals the recipe's the cells are paired
 * with slots. With a different count they cannot be, so the strip's gold profile
 * is cut into the recipe's N equal slots instead (rune-slots.ts); gilding is null
 * (unknown) for a slot the profile cannot call, or for every slot when there is
 * no profile or the pitch is implausible - never shifted onto the wrong rune.
 * `regionAspect` is the capture region's width over its height in pixels.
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
  regionAspect?: number,
): ResolvedRune[] {
  const cells = strip?.cells ?? [];
  const found = resolveRecipe(table, rewardText, cells.length > 0 ? cells.length : undefined);
  if (found.status !== "resolved") return [];
  const slots = found.recipe.runes;
  const aligned = cells.length === slots.length;
  // With a different cell count the strip's extent is checked against its own
  // cells' pitch (see CELL_PITCH_TOLERANCE); fewer than 2 cells cannot give one,
  // so such a strip is not cut at all (a one-cell strip of a 2-rune recipe would
  // otherwise be cut into shifted slots).
  const cellPitch = aligned ? undefined : detectedCellPitch(cells);
  const profileSlots =
    strip?.strip && strip.height !== undefined && regionAspect !== undefined &&
    (aligned || cellPitch !== undefined)
      ? slotsForStrip({ ...strip.strip, height: strip.height }, slots.length, regionAspect, cellPitch)
      : null;
  // Counts agree: gilded when the cells OR the gold profile say so, else the
  // cells' answer. Measured when the rule was chosen (Task 6, replay gildRight of
  // own / RS / TOTAL 90 / 75 / 165 graded slots): cells only 82 / 45 / 127, profile
  // only 81 / 51 / 132, either 82 / 51 / 133. Current totals: fixtures README.
  const gilding = (index: number): boolean | null => {
    if (!aligned) return profileSlots ? profileSlots[index].gilded : null;
    const cell = cells[index].carriesForward;
    return profileSlots?.[index].gilded === true ? true : cell;
  };
  return slots.map((runeId, index) => {
    const verdict = runeVerdict(ratings, runeId);
    return {
      index,
      runeId,
      rating: verdict.rating,
      why: verdict.why,
      carriesForward: gilding(index),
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
  regionAspect?: number,
): ResolvedRune[] {
  if (!trackRunes || !table) return [];
  return resolveRowRunes(table, ratings, rewardText, strip, regionAspect);
}

export type { CombinationTable, Combination };
