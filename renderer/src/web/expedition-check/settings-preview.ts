// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import type { RuneGroup } from "./rune-groups";
import { verdictOf, type ResolvedRune, type RuneVerdicts } from "./rune-value";
import type { ExpeditionRowData } from "./rune-display";

// Sample rows for the settings cards; the rendering is the widget's own component. The
// recipes are real and the rows could share a panel: the game gilds the same slots in every
// row (here the 4th and 6th). Prices are examples. The groups come from the selected preset, see
// previewRow().

export interface PreviewRow {
  row: ExpeditionRowData;
  priceClass: string;
}

function rune(
  index: number,
  runeId: string,
  carriesForward = false,
  group: RuneGroup = "neutral",
): ResolvedRune {
  return { index, runeId, group, why: null, carriesForward, tier: "none" };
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
        rune(3, "opulent", true),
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
        rune(0, "time"),
        rune(1, "ward"),
        rune(2, "arcane"),
        rune(3, "wisdom", true),
        rune(4, "sky"),
        rune(5, "oath", true),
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
        rune(0, "life"),
        rune(1, "tidal"),
        rune(2, "cold"),
        rune(3, "time", true),
        rune(4, "ward"),
      ],
    },
  },
];

/** A sample row with the groups of the selected preset. */
export function previewRow(sample: PreviewRow, verdicts: RuneVerdicts | null): PreviewRow {
  const runes = sample.row.runes.map((r) => ({ ...r, ...verdictOf(verdicts, r.runeId!) }));
  return { ...sample, row: { ...sample.row, runes } };
}

/** The rune cards: a great and a dangerous gold-framed rune, and plain ones in both rows. */
export const RUNE_CARD_ROWS = [PREVIEW_ROWS[0], PREVIEW_ROWS[1]];

/** The colour cards: green, yellow, red. */
export const PRICE_CARD_ROWS = [PREVIEW_ROWS[1], PREVIEW_ROWS[2], PREVIEW_ROWS[0]];

/** For the names cards, which are half as wide: a name short enough not to be cut off. */
export const NAME_PREVIEW_ROW: PreviewRow = {
  priceClass: "text-green-400",
  row: { quantity: 2, displayName: "regal orb", priceText: "33 exalted", runes: [] },
};
