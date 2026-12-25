// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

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
 * How far above a text row a band may end and still be claimed as its own, in
 * text heights (text top minus band bottom). Measured over the replay fixtures
 * (Task 5 fix round 1; text rows whose band is above them, 170 rows):
 *   - own band, gap: -2.1 .. -1.2 for 166 rows (band overlaps the text row; most
 *     are caught by the containing-centre rule), and 0.4, 0.5, 0.7, 0.8 for the
 *     other four;
 *   - the PREVIOUS row's band seen from the next row, gap (163 rows): min 0.27,
 *     p10 0.96, median 1.25, p90 3.75, max 4.38.
 * The two ranges overlap, so no distance separates them cleanly. A row that
 * claims the previous row's band (when that row's text was missed by OCR or
 * rejected by parseLine) would show that row's gilding as its own, so the cap
 * sits below the smallest previous-row gap: 0.25. The four own bands beyond it
 * (0.4 to 0.8) stay unjoined, which costs four joined rows (RH 1920 and 3840);
 * their names still show, only the gilding is lost.
 */
const MAX_GAP_ABOVE = 0.25;

/**
 * One entry per text row: its strip, or null. A strip goes to at most one row.
 *
 * Only strips with cells are candidates. The band whose edges (inclusive) contain
 * the text row's centre wins, the first one if several. Otherwise the nearest
 * band whose centre lies above the text's centre and whose bottom edge is at most
 * MAX_GAP_ABOVE text heights above the text's top. A band below the centre is
 * never taken: strips sit above their text, so one below belongs to the next row.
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

    let si = strips.findIndex(
      (s) => s.cells.length > 0 && centre >= s.y && centre <= s.y + s.height,
    );
    if (si < 0) {
      // Nearest band above, close enough to be this row's own; the first of equals.
      let best = Infinity;
      strips.forEach((s, k) => {
        if (s.cells.length === 0 || stripCentre(k) >= centre) return;
        if (t.y - (s.y + s.height) > MAX_GAP_ABOVE * t.height) return;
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
