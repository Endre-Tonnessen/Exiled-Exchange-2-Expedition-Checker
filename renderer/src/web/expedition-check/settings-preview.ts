// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import type { ResolvedRune } from "./rune-value";
import type { ExpeditionRowData } from "./rune-display";

// Sample rows for the settings previews. Built from real captures so the
// previews show situations that actually occur, and chosen to cover the three
// cases that are easy to confuse:
//   1. a gilded great rune  -> loudest positive signal
//   2. a gilded trap        -> loudest negative signal, and note it carries a
//                              SECOND gilded rune: a row can have more than one
//   3. a great rune that is NOT gilded -> dimmed, because it will not propagate
// The three prices differ, so By rank and Plain look different in their cards.
// Only the data is fake; the rendering is the widget's own component.
function rune(
  index: number,
  runeId: string | null,
  rating: ResolvedRune["rating"],
  carriesForward = false,
): ResolvedRune {
  return { index, runeId, rating, why: null, carriesForward, tier: "none" };
}

export const PREVIEW_ROWS: Array<{ row: ExpeditionRowData; priceClass: string }> = [
  {
    priceClass: "text-red-400",
    row: {
      quantity: 1,
      displayName: "ancient rune of witchcraft",
      priceText: "3.8 exalted",
      runes: [
        rune(0, "arcane", "unrated"),
        rune(1, "bloodletting", "unrated"),
        rune(2, "celestial", "unrated"),
        rune(3, "opulent", "great", true),
      ],
    },
  },
  {
    priceClass: "text-green-400",
    row: {
      quantity: 1,
      displayName: "rune of wisdom",
      priceText: "51 exalted",
      runes: [
        rune(0, "time", "unrated"),
        rune(1, "ward", "unrated"),
        rune(2, "wisdom", "poor", true),
        rune(3, "sky", "unrated"),
        rune(4, "oath", "trap", true),
      ],
    },
  },
  {
    priceClass: "text-yellow-400",
    row: {
      quantity: 1,
      displayName: "rune of reach",
      priceText: "13 exalted",
      runes: [
        rune(0, "arcane", "unrated"),
        rune(1, "momentum", "unrated"),
        rune(2, "opulent", "great"),
        rune(3, "vision", "unrated"),
      ],
    },
  },
];
