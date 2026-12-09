// Route marker: which route edge an area code moves a character to (DESIGN §7).
// Origin: ported from ExileCompass (MIT) `matchScene` in src/lib/campaignEdges.ts,
// changed to match on area codes: a null current, no first-zone reset (attribution
// handles new characters, §6.8), towns match only the next edge or the one after,
// and a code on no edge never moves the marker.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestIndex } from "../data/index";

/** How many zones ahead a search goes once it has left the current act. */
export const LOOKAHEAD = 10;

/** The edge index an area event moves to, or null to stay put. */
export function matchArea(
  index: QuestIndex,
  current: number | null,
  code: string,
): number | null {
  const edges = index.edges;
  if (!edges.some((e) => e.area === code)) return null;
  if (current === null) {
    const first = edges.find((e) => e.area === code);
    return first ? first.index : null;
  }
  const here = edges[current];
  if (!here) return null;

  // A town is visited again and again, so only the next edge or the one after
  // it (a skipped zone) counts as progress.
  if (index.isTown(code)) {
    for (const i of [current + 1, current + 2])
      if (edges[i]?.area === code) return i;
    return null;
  }
  if (here.area === code) return null;

  let best: number | null = null;
  let bestDist = Infinity;
  let dist = 0;
  for (let i = current + 1; i < edges.length; i++) {
    const e = edges[i];
    dist++;
    if (e.act !== here.act && dist > LOOKAHEAD) break;
    if (e.area === code) {
      best = i;
      bestDist = dist;
      break;
    }
  }
  dist = 0;
  for (let i = current - 1; i >= 0; i--) {
    const e = edges[i];
    if (e.act !== here.act) break;
    dist++;
    if (dist >= bestDist) break;
    if (e.area === code) return e.zoneId === here.zoneId ? null : i;
  }
  return best;
}
