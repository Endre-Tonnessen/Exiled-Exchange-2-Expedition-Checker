// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Shared i18n glue and status styling for the quest tracker components.
// Origin: own code; icons and colours come from the spike mockup the owner picked, and the
// one-screen mockup (DESIGN_UI §5.3: done rows faded green, an assumed take marked `?`).
// Read notes/quest-tracker/SOURCES.md before updating.

import { useI18n } from "vue-i18n";
import type { BuffStatus } from "../engine/buffs";
import { buffText, kindLabel } from "../view/labels";
import type { BuffLabel, BuffOption, BuffRow } from "../view/types";

// An unconfirmed buff reads as done (assumed taken); the row adds a small `?`.
export const STATUS_ICON: Record<BuffStatus, string> = {
  collected: "✔",
  missed: "✘",
  here: "📍",
  unconfirmed: "✔",
  ahead: "○",
};

export const STATUS_CLASS: Record<BuffStatus, string> = {
  collected: "text-green-400 opacity-45",
  missed: "text-red-400",
  here: "",
  unconfirmed: "text-green-400 opacity-45",
  ahead: "",
};

export function useBuffLabels() {
  const { t, te } = useI18n();
  // vue-i18n returns the key for a missing entry; te() tells the two apart.
  const lookup = (kind: string) => {
    const key = `quest_tracker.kind.${kind}`;
    return te(key) ? (t(key) as string) : null;
  };
  const text = (row: BuffLabel & { options?: BuffOption[] | null }) =>
    buffText(row, lookup, (options) => t("quest_tracker.one_of", [options]) as string);
  return {
    lookup,
    kind: (kind: string) => kindLabel(kind, lookup),
    text,
    /** A row's label with any merged pair half: "+2 passives, +2 weapon-set". */
    row: (row: BuffRow) => [text(row), ...row.also.map((a) => text(a))].join(", "),
  };
}
