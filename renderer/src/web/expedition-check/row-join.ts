// Pairs OCR text lines with detected rune strips.
//
// The two layers never talk to each other in main, so they are joined in the
// renderer by vertical position - both report y/height as fractions of the SAME
// captured region, which is what makes this possible without either side knowing
// about the other. A text line belongs to the rune strip whose band contains its
// centre, else the nearest band just above it (see joinRows); anything that
// matches nothing simply gets null, which is the correct
// outcome when only one layer produced a result for that row.
//
// Pure on purpose: no Vue, no settings. The widget decides WHETHER to join
// (trackRunes off means this is never called); this only decides HOW.

/** A text row's vertical band, as fractions of the captured region. */
export interface TextBand {
  y: number;
  height: number;
}

/** A detected rune strip; only its geometry and whether it has cells matter here. */
export interface RuneBand {
  y: number;
  height: number;
  cells: unknown[];
}

/**
 * joinRows over only the rows where `eligible[i]` is true; the rest get null and
 * take no part in the contest. The widget passes "survived parseLine": a rejected
 * line (panel title, border noise, a wrapped fragment) is never displayed, so it
 * must not win a strip from a row that is.
 */
export function joinEligibleRows<T extends RuneBand>(
  text: TextBand[],
  strips: T[],
  eligible: boolean[],
): (T | null)[] {
  const idx = text.map((_, i) => i).filter((i) => eligible[i]);
  const joined = joinRows(
    idx.map((i) => text[i]),
    strips,
  );
  const out: (T | null)[] = text.map(() => null);
  idx.forEach((i, k) => (out[i] = joined[k]));
  return out;
}

/**
 * How far from a text row a strip may still belong to it, in text heights: up to
 * 3.0 above its top and 2.0 below its bottom. A rune strip is drawn above its
 * reward text and its band does not always contain the text's centre at the
 * other resolutions (the replay's RH 2560/3840 groups), so a strict
 * centre-inside rule left those rows unjoined. The bound keeps a strip from
 * being claimed by a row several rows away.
 */
const ZONE_ABOVE = 3.0;
const ZONE_BELOW = 2.0;

/**
 * One entry per text row: its strip, or null. A strip goes to at most one row.
 *
 * A strip is a candidate for a row when it has cells and overlaps the search zone
 * (ZONE_ABOVE / ZONE_BELOW). Of the candidates: a band whose edges (inclusive)
 * contain the text row's centre wins, the first one as before; otherwise the
 * nearest band whose centre lies above the text's centre. A band below is never
 * taken unless it contains the centre: strips sit above their text, so one below
 * belongs to the next row.
 *
 * At-most-once: if two text rows pick the same strip (e.g. one reward line
 * wrapped onto two OCR lines), the strip goes to the row whose centre is nearest
 * the strip's centre, and on an exact tie to the earlier row. The loser gets null
 * rather than a second-choice strip, so one strip's runes are never shown twice.
 */
export function joinRows<T extends RuneBand>(
  text: TextBand[],
  strips: T[],
): (T | null)[] {
  const out: (T | null)[] = text.map(() => null);
  // strip index -> winning text index
  const winner = new Map<number, number>();
  const stripCentre = (s: number) => strips[s].y + strips[s].height / 2;
  const dist = (t: number, s: number) =>
    Math.abs(text[t].y + text[t].height / 2 - stripCentre(s));

  text.forEach((t, ti) => {
    const centre = t.y + t.height / 2;
    const zoneTop = t.y - ZONE_ABOVE * t.height;
    const zoneBottom = t.y + t.height + ZONE_BELOW * t.height;
    const inZone = (s: T) =>
      s.cells.length > 0 && s.y <= zoneBottom && s.y + s.height >= zoneTop;

    let si = strips.findIndex(
      (s) => inZone(s) && centre >= s.y && centre <= s.y + s.height,
    );
    if (si < 0) {
      // Nearest band above; the first of equals.
      let best = Infinity;
      strips.forEach((s, k) => {
        if (!inZone(s) || stripCentre(k) >= centre) return;
        const d = centre - stripCentre(k);
        if (d < best) {
          best = d;
          si = k;
        }
      });
    }
    if (si < 0) return;
    const prev = winner.get(si);
    // Strictly nearer replaces; a tie keeps the earlier row (lower index).
    if (prev === undefined || dist(ti, si) < dist(prev, si)) winner.set(si, ti);
  });

  for (const [si, ti] of winner) out[ti] = strips[si];
  return out;
}
