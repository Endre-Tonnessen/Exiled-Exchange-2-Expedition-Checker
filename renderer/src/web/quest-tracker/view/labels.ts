// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Display text for buff rows and total chips. Pure so the fallbacks are testable.
// Origin: own code. Nothing here names a reward: labels come from the data or from i18n
// keyed by buff kind.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { BuffLabel, BuffOption } from "./types";

/** `lookup` returns the translated kind label, or null when i18n has no entry
 * (a kind added to buffs.json before its string); the kind id is shown then. */
export function kindLabel(
  kind: string,
  lookup: (kind: string) => string | null,
): string {
  return lookup(kind) ?? kind;
}

/** The buff's own text when the data has one, else "+<amount> <kind label>". A choice
 * row with no option picked reads "one of: A / B" through `oneOf` (the translated
 * frame around the joined options); once one is picked, the row shows that option. */
export function buffText(
  row: BuffLabel & { options?: BuffOption[] | null },
  lookup: (kind: string) => string | null,
  oneOf?: (options: string) => string,
): string {
  if (row.options && oneOf && !row.options.some((o) => o.picked))
    return oneOf(row.options.map((o) => buffText(o, lookup)).join(" / "));
  return row.text ?? `+${row.amount} ${kindLabel(row.kind, lookup)}`;
}
