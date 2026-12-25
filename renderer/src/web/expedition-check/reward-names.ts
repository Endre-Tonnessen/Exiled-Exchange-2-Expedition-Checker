// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Whether a reward row names its reward, and how wide that makes the widget.
//
// The name after the price ("1x rune of wisdom") only matters when a read goes
// wrong: it is how a misread is spotted. During play it is text covering the game,
// so "hidden" is the default (owner, 2026-12-15) and the other two are for
// troubleshooting. "short" and "full" are exactly what the old uncapNameWidth
// checkbox did off and on, folded into this one setting.

import { RATING_MARK, markerText, rowHighlights, runeLabel, runesToShow } from "./rune-display";
import type { ExpeditionRowData, RuneDisplayMode } from "./rune-display";

export type RewardNames = "hidden" | "short" | "full";

/**
 * Backfill for a widget saved before this setting existed. Hidden whatever the old
 * checkbox held - the owner wanted names off by default for the existing widget too.
 * The old key is dropped so nothing can go on reading it.
 */
export function migrateRewardNames(config: {
  rewardNames?: RewardNames;
  uncapNameWidth?: boolean;
}): void {
  if (config.rewardNames === undefined) config.rewardNames = "hidden";
  delete config.uncapNameWidth;
}

// The rune list's second line is text-xs under a text-lg price, and `ch` here
// resolves against the container's font, so a list character takes about three
// quarters of the room a price character does.
const LIST_CH_SCALE = 0.75;

/**
 * CSS width for the rows container. Every row gets this width, so the boxes line
 * up down the panel.
 *
 * @param mode the rune display, or null when rune tracking is off (no markers drawn)
 */
export function rowsWidth(
  rows: ExpeditionRowData[],
  names: RewardNames,
  mode: RuneDisplayMode | null,
): string {
  // No rows: the container holds a text message instead (idle hint, "no text",
  // OCR error), and the price-only minimum squeezed it to one word per line
  // (owner, seen in browser mode). 26ch is the old default (floor 20 + 6).
  if (rows.length === 0) return "26ch";
  if (names === "short") return "16rem";
  const hidden = names === "hidden";
  const longest = rows.reduce(
    (max, r) => {
      // The inline rune markers share the price line, so they have to be counted
      // or they wrap - which would silently undo the whole point of the one-line
      // summary mode by making rows two lines tall again anyway. Plural: a row
      // can carry more than one gilded rune.
      const markerLen =
        mode === null
          ? 0
          : rowHighlights(r.runes).reduce((n, rune) => n + markerText(rune).length + 1, 0);
      const line = hidden
        ? r.priceText.length + markerLen
        : `${r.quantity}x ${r.displayName}`.length + r.priceText.length + markerLen;
      // Without the name, the second rune line is often the widest thing in the
      // row. With a name it was never counted, and still isn't: that layout is
      // left exactly as it was.
      const list =
        hidden && mode !== null && mode !== "summary"
          ? Math.ceil(
              runesToShow(r.runes, mode).reduce(
                (n, rune) => n + runeLabel(rune).length + RATING_MARK[rune.rating].length + 2,
                0,
              ) * LIST_CH_SCALE,
            )
          : 0;
      return Math.max(max, line, list);
    },
    hidden ? 4 : 20,
  );
  // Padding: px-3 either side plus the gaps. The name layouts keep their old +6.
  return `${longest + (hidden ? 3 : 6)}ch`;
}
