// Quest signals compiled to positional ids, and the rule for which log events fire them.
// Origin: ported from ExilePact2 (MIT, see the licence notice in
// public/data/quest-tracker/quests.json `_source`): `fires_on` in qt-engine/src/engine.rs,
// minus `screen`, `system` and `level{min}` signals. Evidence is a set of signal ids per
// quest, so applying the same event twice adds nothing (DECISIONS.md Phase 2, decision 11).
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestDef, Signal } from "../data/types";
import type { QuestLogEvent } from "../log/events";
import type { CharacterState } from "./state";

export type Role = "unlock" | "start" | "done" | "window" | { step: number };

export interface CompiledSignal {
  id: string;
  role: Role;
  signal: Signal;
}

/** Ids are positional: `unlock/0`, `start/0`, `done/1`, `window/0`, `step/<stepId>/<i>`. */
export function compileSignals(q: QuestDef): CompiledSignal[] {
  const out: CompiledSignal[] = [];
  const list = (name: string, role: Role, signals: Signal[] | undefined) =>
    (signals ?? []).forEach((signal, i) =>
      out.push({ id: `${name}/${i}`, role, signal }),
    );
  list("unlock", "unlock", q.unlock);
  list("start", "start", q.start);
  list("done", "done", q.done);
  list("window", "window", q.window_closes);
  q.steps.forEach((s, k) =>
    s.signals.forEach((signal, i) =>
      out.push({ id: `step/${s.id}/${i}`, role: { step: k }, signal }),
    ),
  );
  return out;
}

/** `area` is the character's current area when the event happened. */
export function firesOn(
  s: Signal,
  ev: QuestLogEvent,
  area: string | null,
): boolean {
  const inArea = (want: string | undefined) =>
    want === undefined || want === area;
  switch (s.kind) {
    case "area":
      return ev.kind === "area" && ev.code === s.code;
    case "npc":
      return (
        ev.kind === "npc" &&
        ev.speaker === s.speaker &&
        (s.line === undefined || s.line === ev.text) &&
        inArea(s.area)
      );
    case "reward":
      return ev.kind === "received" && ev.stat === s.text && inArea(s.area);
    case "points":
      return ev.kind === "points" && ev.pool === s.type && inArea(s.area);
    case "level_up":
      return ev.kind === "level" && ev.level === s.level && s.area === area;
    case "quest":
      return false; // computed by status, never by an event
  }
}

/** Adds the ids of every signal the event fires. Call after `ch.area` is updated. */
export function applyEvidence(
  ch: CharacterState,
  ev: QuestLogEvent,
  compiled: Map<string, CompiledSignal[]>,
): void {
  for (const [questId, signals] of compiled) {
    for (const c of signals) {
      if (!firesOn(c.signal, ev, ch.area)) continue;
      let set = ch.evidence.get(questId);
      if (!set) ch.evidence.set(questId, (set = new Set()));
      set.add(c.id);
    }
  }
}
