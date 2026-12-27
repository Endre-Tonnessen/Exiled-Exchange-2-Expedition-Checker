// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import type { ResolvedRune } from "./rune-value";
import type { ExpeditionRowData } from "./rune-display";

// Sample rows for the settings cards; the rendering is the widget's own component. The
// recipes are real and the rows could share a panel: the game gilds the same slots in every
// row (here the 4th and 6th). Prices are examples.

export interface PreviewRow {
  row: ExpeditionRowData;
  priceClass: string;
}

function rune(
  index: number,
  runeId: string,
  rating: ResolvedRune["rating"] = "unrated",
  carriesForward = false,
  dangerous = false,
): ResolvedRune {
  return { index, runeId, rating, dangerous, why: null, carriesForward, tier: "none" };
}

export const PREVIEW_ROWS: PreviewRow[] = [
  {
    priceClass: "text-red-400",
    row: {
      quantity: 1,
      displayName: "ancient rune of witchcraft",
      priceText: "3.8 exalted",
      runes: [
        rune(0, "arcane"),
        rune(1, "bloodletting"),
        rune(2, "celestial"),
        rune(3, "opulent", "great", true),
      ],
    },
  },
  {
    priceClass: "text-green-400",
    row: {
      quantity: 1,
      displayName: "hedgewitch assandra s rune of wisdom",
      priceText: "51 exalted",
      runes: [
        rune(0, "time", "good"),
        rune(1, "ward"),
        rune(2, "arcane"),
        rune(3, "wisdom", "poor", true),
        rune(4, "sky"),
        rune(5, "oath", "good", true, true),
      ],
    },
  },
  {
    priceClass: "text-yellow-400",
    row: {
      quantity: 1,
      displayName: "craiceann s rune of warding",
      priceText: "24 exalted",
      runes: [
        rune(0, "life", "poor"),
        rune(1, "tidal"),
        rune(2, "cold"),
        rune(3, "time", "good", true),
        rune(4, "ward"),
      ],
    },
  },
];

/** For the names cards, which are half as wide. */
export const NAME_PREVIEW_ROWS: PreviewRow[] = [
  {
    priceClass: "text-red-400",
    row: { quantity: 1, displayName: "chaos orb", priceText: "14 exalted", runes: [] },
  },
  {
    priceClass: "text-green-400",
    row: { quantity: 2, displayName: "regal orb", priceText: "33 exalted", runes: [] },
  },
];

/** What each look means; `key` is the text's i18n key. No runes: the "runes ?" marker. */
export const RUNE_LEGEND: Array<{ key: string; runes: ResolvedRune[] }> = [
  { key: "legend_great", runes: [rune(0, "opulent", "great", true)] },
  { key: "legend_dangerous", runes: [rune(0, "oath", "good", true, true)] },
  { key: "legend_rated", runes: [rune(0, "bond", "good", true), rune(1, "life", "poor", true)] },
  { key: "legend_unrated", runes: [rune(0, "tidal", "unrated", true)] },
  { key: "legend_plain", runes: [rune(0, "tidal")] },
  { key: "legend_unread", runes: [] },
];
