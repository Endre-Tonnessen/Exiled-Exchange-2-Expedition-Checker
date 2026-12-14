// Shared i18n glue and status styling for the quest tracker components.
// Origin: own code; icons and colours come from the spike mockup the owner picked.
// Read notes/quest-tracker/SOURCES.md before updating.

import { useI18n } from "vue-i18n";
import type { BuffStatus } from "../engine/buffs";
import { buffText, kindLabel, statusNote } from "../view/labels";
import type { BuffLabel, BuffRow } from "../view/types";

export const STATUS_ICON: Record<BuffStatus, string> = {
  collected: "✔",
  missed: "✘",
  here: "📍",
  unconfirmed: "?",
  ahead: "○",
};

export const STATUS_CLASS: Record<BuffStatus, string> = {
  collected: "text-green-400",
  missed: "text-red-400",
  here: "text-yellow-300",
  unconfirmed: "text-gray-400",
  ahead: "text-gray-400",
};

export function useBuffLabels() {
  const { t, te } = useI18n();
  // vue-i18n returns the key for a missing entry; te() tells the two apart.
  const lookup = (kind: string) => {
    const key = `quest_tracker.kind.${kind}`;
    return te(key) ? (t(key) as string) : null;
  };
  return {
    lookup,
    note: (status: BuffRow["status"]) =>
      statusNote(status, (key) => t(`quest_tracker.${key}`) as string),
    kind: (kind: string) => kindLabel(kind, lookup),
    text: (row: BuffLabel & { oneOf?: BuffRow["oneOf"] }) =>
      buffText(row, lookup, (options) =>
        t("quest_tracker.one_of", [options]) as string,
      ),
  };
}
