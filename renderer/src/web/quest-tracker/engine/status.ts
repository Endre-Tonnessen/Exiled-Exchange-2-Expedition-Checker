// A quest's status from a character's evidence and overrides, first rule wins.
// Origin: ported from ExilePact2 (MIT, see the licence notice in
// public/data/quest-tracker/quests.json `_source`): `status_of`, `unskipped_status` and
// `role_fired` in qt-engine/src/engine.rs (DECISIONS.md Phase 2, decision 2), including the cycle guard.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestStatus } from "../data/types";
import type { QuestIndex } from "../data/index";
import type { CompiledSignal, Role } from "./evidence";
import type {
  CharacterOverrides,
  CharacterState,
  ItemOverrides,
} from "./state";

type Compiled = Map<string, CompiledSignal[]>;

interface Ctx {
  ch: CharacterState;
  ov: CharacterOverrides | undefined;
  index: QuestIndex;
  compiled: Compiled;
  memo: Map<string, QuestStatus>;
  visiting: Set<string>;
}

const sameRole = (a: Role, b: Role) =>
  typeof a === "string" || typeof b === "string" ? a === b : a.step === b.step;

function itemOverrides(
  ov: CharacterOverrides | undefined,
  id: string,
): ItemOverrides {
  return ov?.items[`quest:${id}`] ?? { done: null, skipped: false, ticks: [] };
}

function roleFired(c: Ctx, questId: string, role: Role): boolean {
  const evidence = c.ch.evidence.get(questId);
  return (c.compiled.get(questId) ?? [])
    .filter((s) => sameRole(s.role, role))
    .some((s) => {
      if (s.signal.kind === "quest") {
        const other = s.signal.id;
        return (
          c.index.questById.has(other) && statusOf(c, other) === s.signal.status
        );
      }
      return evidence?.has(s.id) === true;
    });
}

function statusOf(c: Ctx, questId: string): QuestStatus {
  const memo = c.memo.get(questId);
  if (memo) return memo;
  // A cycle of `quest` signals: the quest being computed counts as locked for the
  // signal that refers back to it.
  if (c.visiting.has(questId)) return "locked";
  c.visiting.add(questId);
  const status = itemOverrides(c.ov, questId).skipped
    ? "skipped"
    : unskippedStatus(c, questId);
  c.visiting.delete(questId);
  c.memo.set(questId, status);
  return status;
}

function unskippedStatus(c: Ctx, questId: string): QuestStatus {
  const q = c.index.questById.get(questId);
  if (!q) return "locked";
  const ov = itemOverrides(c.ov, questId);
  if (
    ov.done === true ||
    (ov.done !== false && roleFired(c, questId, "done"))
  ) {
    return "done";
  }
  if (q.detection !== "auto" && roleFired(c, questId, "window"))
    return "unknown";
  if (
    ov.ticks.length > 0 ||
    q.steps.some((_, k) => roleFired(c, questId, { step: k })) ||
    // A fired `start` is in progress with no step reached.
    roleFired(c, questId, "start")
  ) {
    return "in_progress";
  }
  if (q.unlock.length === 0 || roleFired(c, questId, "unlock"))
    return "available";
  return "locked";
}

export function questStatus(
  ch: CharacterState,
  ov: CharacterOverrides | undefined,
  index: QuestIndex,
  compiled: Compiled,
  questId: string,
): QuestStatus {
  return statusOf(
    { ch, ov, index, compiled, memo: new Map(), visiting: new Set() },
    questId,
  );
}

/** Step ids with evidence or a tick. */
export function firedSteps(
  ch: CharacterState,
  ov: CharacterOverrides | undefined,
  index: QuestIndex,
  compiled: Compiled,
  questId: string,
): string[] {
  const q = index.questById.get(questId);
  if (!q) return [];
  const ticks = new Set(itemOverrides(ov, questId).ticks);
  const evidence = ch.evidence.get(questId);
  const signals = compiled.get(questId) ?? [];
  return q.steps
    .filter(
      (s, k) =>
        ticks.has(s.id) ||
        signals.some(
          (c) =>
            typeof c.role === "object" &&
            c.role.step === k &&
            evidence?.has(c.id) === true,
        ),
    )
    .map((s) => s.id);
}
