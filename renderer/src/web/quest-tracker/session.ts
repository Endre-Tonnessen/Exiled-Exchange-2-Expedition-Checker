// One live quest-tracker session: log feed + engine + saved overrides + undo.
// Origin: written for this fork (PHASE_3_WIDGET plan, Task 4, decisions 3-6 and 11).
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
  private undoStack: Record<string, CharacterOverrides>[] = [];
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
    const key: ItemKey = `route:${id}`;
    this.toggleDone(name, key);
  }

  toggleQuestDone(name: string, id: string): void {
    this.toggleDone(name, `quest:${id}`);
  }

  assign(name: string, key: string, buffId: string | null): void {
    this.act(() => this.engine.assignUnassigned(name, key, buffId));
  }

  acceptJump(name: string): void {
    this.act(() => this.engine.acceptJump(name));
  }

  pin(name: string | null): void {
    // Live only (decision 4): nothing to save, so no undo entry either.
    this.engine.pin(name);
    this.deps.onChange();
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.engine.setOverrides(prev);
    this.persist();
    this.deps.requestResync();
    this.deps.onChange(); // same reason as in externalOverrides
    return true;
  }

  private toggleDone(name: string, key: ItemKey): void {
    // `null`, not `undefined`: the engine drops undefined patch fields.
    const done = this.engine.overrides()[name]?.items[key]?.done === true;
    this.act(() =>
      this.engine.setItemOverride(name, key, { done: done ? null : true }),
    );
  }

  private act(apply: () => void): void {
    this.undoStack.push(clone(this.engine.overrides()));
    if (this.undoStack.length > UNDO_DEPTH) this.undoStack.shift();
    apply();
    this.persist();
    this.deps.onChange();
  }

  private persist(): void {
    const overrides = clone(this.engine.overrides());
    this.lastSaved = JSON.stringify(overrides);
    // Hidden characters (decision 9) are not "known": party members the log named.
    const excluded = this.engine.excludedNames();
    const known = [...this.engine.characters().keys()].filter(
      (n) => !excluded.has(n),
    );
    this.deps.save({ overrides, known });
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
