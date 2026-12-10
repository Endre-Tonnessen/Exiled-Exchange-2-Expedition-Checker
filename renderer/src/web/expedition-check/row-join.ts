// Pairs OCR text lines with detected rune strips.
//
// The two layers never talk to each other in main, so they are joined in the
// renderer by vertical position - both report y/height as fractions of the SAME
// captured region, which is what makes this possible without either side knowing
// about the other. A text line belongs to the rune strip whose band contains its
// centre; anything that matches nothing simply gets null, which is the correct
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
 * One entry per text row: its strip, or null. A strip goes to at most one row.
 *
 * Today's rule is kept: the text row's centre must fall inside the strip's band
 * (edges inclusive), and a strip with no cells is never joined. Of several strips
 * containing a centre, the first wins, as before.
 *
 * At-most-once is new: if two text rows' centres land in the same strip (e.g. one
 * reward line wrapped onto two OCR lines), the strip goes to the row whose centre
 * is nearest the strip's centre, and on an exact tie to the earlier row. The loser
 * gets null rather than a second-choice strip, so one strip's runes are never
 * shown twice.
 */
export function joinRows<T extends RuneBand>(
  text: TextBand[],
  strips: T[],
): (T | null)[] {
  const out: (T | null)[] = text.map(() => null);
  // strip index -> winning text index
  const winner = new Map<number, number>();
  const dist = (t: number, s: number) =>
    Math.abs(text[t].y + text[t].height / 2 - (strips[s].y + strips[s].height / 2));

  text.forEach((t, ti) => {
    const centre = t.y + t.height / 2;
    const si = strips.findIndex(
      (s) => s.cells.length > 0 && centre >= s.y && centre <= s.y + s.height,
    );
    if (si < 0) return;
    const prev = winner.get(si);
    // Strictly nearer replaces; a tie keeps the earlier row (lower index).
    if (prev === undefined || dist(ti, si) < dist(prev, si)) winner.set(si, ti);
  });

  for (const [si, ti] of winner) out[ti] = strips[si];
  return out;
}
