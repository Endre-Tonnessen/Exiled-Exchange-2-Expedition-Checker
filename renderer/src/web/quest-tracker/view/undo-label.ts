// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// What the header's undo button says it will revert. Pure, so it is testable without Vue.
// Origin: written for this fork (owner fixes after the browser check, O2).
// The session stores a small descriptor next to each undo snapshot; the names are looked
// up here from the data, so nothing in code names a reward.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestIndex } from "../data/index";
import { buffText } from "./labels";

/** A hand action the undo button can take back. `done` is the state the action left. */
export type UndoDescriptor =
  | { kind: "buff"; id: string; done: boolean }
  | { kind: "assign"; buffId: string | null; reward: string | null };

/** An i18n key under `quest_tracker` (without the namespace) and its arguments. */
export interface UndoLabel {
  key: string;
  args: string[];
}

function buffLabel(
  index: QuestIndex,
  id: string,
  kindLookup: (kind: string) => string | null,
): string {
  const buff = index.data.buffs.find((b) => b.id === id);
  return buff
    ? buffText(
        {
          text: buff.texts?.[0]?.text ?? null,
          amount: buff.amount,
          kind: buff.kind,
        },
        kindLookup,
      )
    : id;
}

export function undoLabel(
  index: QuestIndex,
  d: UndoDescriptor,
  kindLookup: (kind: string) => string | null,
): UndoLabel {
  switch (d.kind) {
    case "buff":
      return {
        key: d.done ? "undo_buff_done" : "undo_buff_open",
        args: [buffLabel(index, d.id, kindLookup)],
      };
    case "assign": {
      if (d.buffId === null)
        return { key: "undo_unassign", args: [d.reward ?? ""] };
      const target = buffLabel(index, d.buffId, kindLookup);
      // A points reward has no text of its own: the buff's generated text stands in.
      return { key: "undo_assign", args: [d.reward ?? target, target] };
    }
  }
}
