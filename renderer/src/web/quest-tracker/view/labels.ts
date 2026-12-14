// Display text for buff rows and total chips. Pure so the fallbacks are testable.
// Origin: own code. Nothing here names a reward: labels come from the data or from i18n
// keyed by buff kind.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { BuffRow } from "./types";

/** `lookup` returns the translated kind label, or null when i18n has no entry
 * (a kind added to buffs.json before its string); the kind id is shown then. */
export function kindLabel(
  kind: string,
  lookup: (kind: string) => string | null,
): string {
  return lookup(kind) ?? kind;
}

/** The buff's own text when the data has one, else "+<amount> <kind label>". */
export function buffText(
  row: Pick<BuffRow, "text" | "amount" | "kind">,
  lookup: (kind: string) => string | null,
): string {
  return row.text ?? `+${row.amount} ${kindLabel(row.kind, lookup)}`;
}

/** Label and hint for a status the log can't prove; null for every other status.
 * `lookup` returns the translated string for a quest_tracker key suffix. */
export function statusNote(
  status: BuffRow["status"],
  lookup: (key: string) => string,
): { label: string; hint: string } | null {
  return status === "unconfirmed"
    ? { label: lookup("unconfirmed"), hint: lookup("unconfirmed_hint") }
    : null;
}
