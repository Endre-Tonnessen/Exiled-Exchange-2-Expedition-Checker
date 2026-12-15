// What the header's undo button says it will revert. Pure, so it is testable without Vue.
// Origin: written for this fork (owner fixes after the browser check, O2).
// The session stores a small descriptor next to each undo snapshot; the names are looked
// up here from the data, so nothing in code names an objective, a quest or a reward.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestIndex } from "../data/index";
import { buffText } from "./labels";

/** A hand action the undo button can take back. `done` is the state the action left. */
export type UndoDescriptor =
  | { kind: "tick"; id: string; done: boolean }
  | { kind: "quest"; id: string; done: boolean }
  | { kind: "buff"; id: string; done: boolean }
  | { kind: "assign"; buffId: string | null; reward: string | null }
  | { kind: "jump"; count: number };

/** An i18n key under `quest_tracker` (without the namespace) and its arguments. */
export interface UndoLabel {
  key: string;
  args: string[];
}

function objectiveText(index: QuestIndex, id: string): string {
  for (const r of index.data.route)
    for (const z of r.zones)
      for (const o of z.objectives) if (o.id === id) return o.text;
  return id; // the data changed since the action: the id is still better than nothing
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
    case "tick":
      return {
        key: d.done ? "undo_tick" : "undo_untick",
        args: [objectiveText(index, d.id)],
      };
    case "quest": {
      const name = index.questById.get(d.id)?.name ?? d.id;
      return { key: d.done ? "undo_quest_done" : "undo_quest_open", args: [name] };
    }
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
    case "jump":
      return { key: "undo_jump", args: [String(d.count)] };
  }
}
