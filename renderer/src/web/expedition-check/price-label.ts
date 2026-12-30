// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import { normalize } from "./parsing";
import type { ExpeditionRowData } from "./rune-display";

type PricedRow = Pick<ExpeditionRowData, "quantity" | "displayName" | "priceText">;

/** "5x Random Currency" can't be priced: it could be anything. So it could be five Mirrors. - Tønna */
export function isMirrorDream(row: PricedRow): boolean {
  return row.priceText === "?" && normalize(row.displayName) === "random currency";
}

/**
 * What a row shows as its price. Only the drawn text: priceText stays "?", which is what the
 * value ranking and the "fit the box" hint look at. Lower case like the currency names, as the
 * font draws those as small capitals.
 */
export function priceLabel(row: PricedRow): string {
  return isMirrorDream(row) ? `${row.quantity}x mirror of kalandra` : row.priceText;
}
