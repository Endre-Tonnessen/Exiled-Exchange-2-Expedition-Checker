// Cutting a detected strip into the recipe's N slots and reading gilding per slot.
//
// Vision cannot reliably SPLIT a row into cells (cell count is right on only
// 189/206 joined rows), but it reads gold well as a per-column profile along the
// strip (vertical cage bars show as narrow peaks). The reward text already says how many runes
// there are, so the renderer cuts the strip into N equal slots itself and asks, per
// slot, "is there a gilded frame here?". No cell splitting involved.

/** Bins across the strip's width in `goldProfile`. Fixed so vision and renderer agree. */
export const GOLD_BINS = 96;

export interface GoldStrip {
  /** fraction of the region's width */
  x: number;
  width: number;
  /** fraction of the region's height */
  height: number;
  /** per-bin peak share of gold-band pixels down the icon zone, GOLD_BINS long, across `width` */
  goldProfile: number[];
}

// A cage is a pair of vertical gold bars at a slot's two edges, so a slot's
// score is the WEAKER of its left-edge and right-edge peaks (a lone bar is
// usually a caged neighbour's bleeding in, see classifyRowCells). Measured on the
// 135 truth slots whose strip passes the pitch check (32 gilded, 103 plain; the
// brief said 175 graded slots, but unjoined rows have no strip): plain slots score
// 0.00 (max 0.02); gilded slots median 0.50, p10 0.33, and 4 of 32 below 0.10
// (RS 1080p-1, whose cage is thin: one bar peaks 0.19-0.20, the other 0.04-0.08).
// Hence: >= 0.10 gilded, <= 0.03 plain, the gap is "unknown" rather than a guess.
export const GILDED_MIN = 0.1;
export const PLAIN_MAX = 0.03;
/** Each edge window covers this share of the slot, from the edge inward... */
const EDGE_WINDOW = 0.4;
/** ...and reaches this many bins OUTWARD, because the strip's extent is a few px off the first cell (task 6 measurement: the cage bars of full_uncropped_5rows slot 2 sit 2-3 bins outside an equal-width cut). Plain slots still scored 0.00 with 3. */
const EDGE_REACH_BINS = 3;

/**
 * Slot pitch must be a plausible rune cell, in band heights. The brief said
 * 0.6-1.5; measured on the 206 joined strips the true pitch runs 0.48-1.13 (rows
 * of 6-8 runes have smaller cells: 0.51-0.55), and 0.6 rejected 66 of 129 truth
 * rows. 0.45 keeps all of them.
 */
const PITCH_MIN = 0.45;
const PITCH_MAX = 1.5;

/** Edge score of each of `count` equal slots, or null when the strip cannot be cut sensibly. */
export function slotGoldShares(strip: GoldStrip, count: number, regionAspect: number): number[] | null {
  if (!Number.isInteger(count) || count < 1) return null;
  if (strip.goldProfile.length !== GOLD_BINS) return null;
  if (!(strip.height > 0) || !(regionAspect > 0)) return null;
  // pitch per slot in units of the band height; regionAspect = regionWidthPx / regionHeightPx
  const pitch = (strip.width * regionAspect) / (count * strip.height);
  if (pitch < PITCH_MIN || pitch > PITCH_MAX) return null;
  const p = strip.goldProfile;
  const peak = (from: number, to: number) => {
    let best = 0;
    for (let b = Math.max(0, from); b < Math.min(GOLD_BINS, to); b++) best = Math.max(best, p[b]);
    return best;
  };
  const per = GOLD_BINS / count;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const from = Math.round(i * per);
    const to = Math.max(from + 1, Math.round((i + 1) * per));
    const w = Math.max(1, Math.round((to - from) * EDGE_WINDOW));
    const leftIn = peak(from, from + w);
    const rightIn = peak(to - w, to);
    const left = Math.max(leftIn, peak(from - EDGE_REACH_BINS, from));
    const right = Math.max(rightIn, peak(to, to + EDGE_REACH_BINS));
    // At least one bar must lie inside the slot itself. Without this a PLAIN slot
    // between two caged ones reads gilded: the left neighbour's right bar and the
    // right neighbour's left bar both fall inside the outward reach, and look just
    // like a cage a few bins off.
    out.push(Math.min(left, right, Math.max(leftIn, rightIn)));
  }
  return out;
}

/** Gilding per slot: true / false when the gold share is clear, null in the ambiguous gap. */
export function slotsForStrip(
  strip: GoldStrip,
  count: number,
  regionAspect: number,
): { gilded: boolean | null }[] | null {
  const shares = slotGoldShares(strip, count, regionAspect);
  if (!shares) return null;
  return shares.map((s) => ({ gilded: s >= GILDED_MIN ? true : s <= PLAIN_MAX ? false : null }));
}
