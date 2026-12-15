// One live quest-tracker session: log feed + engine + saved overrides + undo.
// Origin: written for this fork (DECISIONS.md Phase 3, decisions 3-6 and 11).
// Read notes/quest-tracker/SOURCES.md before updating.
//
// Pure TS with no timers and no Vue: the widget creates one on mount, drops it on
// unmount, and only displays views and calls these methods.

import type { QuestLogMessage, QuestLogStatus } from "@ipc/quest-log";
import { indexQuestData, type QuestIndex } from "./data/index";
import { loadQuestData } from "./data/load";
import type { QuestData, QuestDataFile } from "./data/types";
import { QuestEngine } from "./engine/engine";
import type { CharacterOverrides, ItemKey } from "./engine/state";
import { QuestLogFeed } from "./log/feed";
import type { UndoDescriptor } from "./view/undo-label";
import { listedNames } from "./view/header";

export interface SessionDeps {
  data: QuestData;
  overrides: Record<string, CharacterOverrides>; // cloned on the way in
  requestResync: () => void;
  save: (s: {
    overrides: Record<string, CharacterOverrides>;
    known: string[];
  }) => void;
  onChange: () => void; // bump the view
}

const UNDO_DEPTH = 20;

// Decision 11: a JSON round trip is the one way overrides cross the session boundary,
// so the engine, the config and the undo stack never share an object.
const clone = (o: Record<string, CharacterOverrides>) =>
  JSON.parse(JSON.stringify(o)) as Record<string, CharacterOverrides>;

export class QuestTrackerSession {
  readonly engine: QuestEngine;
  readonly index: QuestIndex;
  status: QuestLogStatus = "off";
  private feed: QuestLogFeed;
  // Each entry pairs the overrides from before a hand action with what the action was,
  // so the header button can say what a click reverts. Log-derived state is not here.
  private undoStack: {
    before: Record<string, CharacterOverrides>;
    what: UndoDescriptor;
  }[] = [];

  // What the config holds as far as this session knows. Starting from the passed-in
  // overrides lets the config's first echo of them be ignored (decision 5).
  private lastSaved: string;

  constructor(
    private deps: SessionDeps,
    clientId: string,
  ) {
    this.index = indexQuestData(deps.data);
    this.engine = new QuestEngine(deps.data);
    this.engine.setOverrides(clone(deps.overrides));
    this.lastSaved = JSON.stringify(deps.overrides);
    this.feed = new QuestLogFeed(clientId, {
      onReplay: (lines) => this.replay(lines),
      onLive: (lines) => {
        this.engine.applyLines(lines, { live: true });
        this.deps.onChange();
      },
      onStatus: (s) => {
        this.status = s;
        this.deps.onChange();
      },
      requestResync: () => this.deps.requestResync(),
    });
  }

  start(): void {
    this.feed.start();
  }

  handle(msg: QuestLogMessage): void {
    this.feed.handle(msg);
  }

  replay(lines: string[]): void {
    this.engine.resetEvidence();
    this.engine.applyLines(lines);
    this.persist();
    this.deps.onChange();
  }

  /** Overrides edited outside the session (settings page): reload them unless they are
   * just the session's own last save coming back through the config. */
  externalOverrides(o: Record<string, CharacterOverrides>): void {
    if (JSON.stringify(o) === this.lastSaved) return;
    this.engine.setOverrides(clone(o));
    this.lastSaved = JSON.stringify(o);
    this.undoStack = [];
    this.deps.requestResync();
    // Also bump the view: if main never answers the resync (status off) it would stay stale.
    this.deps.onChange();
  }

  tickObjective(name: string, id: string): void {
    this.toggleDone(name, `route:${id}`, (done) => ({ kind: "tick", id, done }));
  }

  toggleQuestDone(name: string, id: string): void {
    this.toggleDone(name, `quest:${id}`, (done) => ({ kind: "quest", id, done }));
  }

  /** Hand "taken"/"not taken" on one row, which may stand for several buffs (a choice
   * group, a points pair): one undo entry for the lot. The label names the buff the row
   * now reads as taken, else the first. */
  setBuffDone(name: string, changes: Record<string, boolean>): void {
    const ids = Object.keys(changes);
    if (ids.length === 0) return;
    const id = ids.find((i) => changes[i]) ?? ids[0];
    this.act({ kind: "buff", id, done: changes[id] }, () => {
      for (const i of ids)
        this.engine.setItemOverride(name, `buff:${i}`, { done: changes[i] });
    });
  }

  assign(name: string, key: string, buffId: string | null): void {
    // Read before the engine drops the entry; the label names the reward.
    const u = this.engine.unassigned(name).find((x) => x.key === key);
    this.act({ kind: "assign", buffId, reward: u?.text ?? null }, () =>
      this.engine.assignUnassigned(name, key, buffId),
    );
  }

  acceptJump(name: string): void {
    const count = this.engine.jumpOffer(name)?.objectives.length ?? 0;
    this.act({ kind: "jump", count }, () => this.engine.acceptJump(name));
  }

  pin(name: string | null): void {
    // Live only (decision 4): nothing to save, so no undo entry either.
    this.engine.pin(name);
    this.deps.onChange();
  }

  /** What `undo()` would take back, or null when there is nothing to undo. */
  undoTop(): UndoDescriptor | null {
    return this.undoStack[this.undoStack.length - 1]?.what ?? null;
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.engine.setOverrides(prev.before);
    this.persist();
    this.deps.requestResync();
    this.deps.onChange(); // same reason as in externalOverrides
    return true;
  }

  private toggleDone(
    name: string,
    key: ItemKey,
    what: (done: boolean) => UndoDescriptor,
  ): void {
    // `null`, not `undefined`: the engine drops undefined patch fields.
    const done = this.engine.overrides()[name]?.items[key]?.done === true;
    this.act(what(!done), () =>
      this.engine.setItemOverride(name, key, { done: done ? null : true }),
    );
  }

  private act(what: UndoDescriptor, apply: () => void): void {
    this.undoStack.push({ before: clone(this.engine.overrides()), what });
    if (this.undoStack.length > UNDO_DEPTH) this.undoStack.shift();
    apply();
    this.persist();
    this.deps.onChange();
  }

  private persist(): void {
    const overrides = clone(this.engine.overrides());
    this.lastSaved = JSON.stringify(overrides);
    // Hidden characters (decision 9) are not "known": party members the log named, and
    // strangers in town (RESEARCH_1_0 §5).
    this.deps.save({ overrides, known: listedNames(this.engine) });
  }
}

export async function createSession(
  fetchJson: (f: QuestDataFile) => Promise<unknown>,
  deps: Omit<SessionDeps, "data">,
  clientId: string,
): Promise<QuestTrackerSession> {
  const data = await loadQuestData(fetchJson);
  return new QuestTrackerSession({ ...deps, data }, clientId);
}
