// The quest engine: routes log events to per-character records (DESIGN.md §6).
// Origin: own code; attribution rules from DESIGN §6 and plan Decisions 3, 4, 5, 7.
// Tasks 4-7 add status, buffs, route and drift through `applyToCharacter`.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestData, QuestStatus } from "../data/types";
import { indexQuestData, type QuestIndex } from "../data/index";
import { parseLine } from "../log/parse-line";
import type { QuestLogEvent } from "../log/events";
import {
  newCharacter,
  type CharacterOverrides,
  type CharacterState,
  type ItemKey,
  type ItemOverrides,
} from "./state";
import { applyEvidence, compileSignals, type CompiledSignal } from "./evidence";
import { firedSteps, questStatus } from "./status";
import {
  applyBuffEvent,
  buffStatus,
  choicePick,
  type BuffStatus,
} from "./buffs";

export interface CharacterSnapshot {
  name: string;
  cls: string | null;
  level: number | null;
  area: string | null;
  campaignArea: string | null;
  visitedOtherThanFirst: boolean;
  evidence: [string, string[]][];
  collected: [string, string][];
  choice: [string, string | null][];
  unassigned: CharacterState["unassigned"];
  routeIndex: number | null;
}

/** Plain, sorted and serialisable; leaves out live-only state (Decision 11). */
export interface EngineSnapshot {
  characters: CharacterSnapshot[];
  active: string | null;
  held: boolean;
  queued: number;
  version: string | null;
  excludedReceived: number;
  quests: Record<string, Record<string, QuestStatus>>;
  buffs: Record<string, Record<string, BuffStatus>>;
  choices: Record<string, Record<string, string | null>>;
  unassigned: Record<string, CharacterState["unassigned"]>;
}

type NamedEvent = Extract<
  QuestLogEvent,
  { kind: "received" | "lost" | "level" }
>;

export class QuestEngine {
  private readonly index: QuestIndex;
  private chars = new Map<string, CharacterState>();
  private activeName: string | null = null;
  private held = true;
  private maybeNew = false;
  private queue: QuestLogEvent[] = [];
  private excluded = new Set<string>();
  private pinned: string | null = null;
  private version: string | null = null;
  private excludedReceived = 0;
  private overridesByName: Record<string, CharacterOverrides> = {};
  private readonly compiled: Map<string, CompiledSignal[]>;

  constructor(data: QuestData) {
    this.index = indexQuestData(data);
    this.compiled = new Map(data.quests.map((q) => [q.id, compileSignals(q)]));
  }

  /** Parses with the data's speakers; null lines go to drift (Task 7). */
  applyLines(lines: string[], opts: { live?: boolean } = {}): void {
    for (const line of lines) {
      const ev = parseLine(line, this.index.speakers);
      if (ev) this.apply(ev, opts);
      // Task 7: count unparsed lines that look like campaign lines as drift.
    }
  }

  apply(ev: QuestLogEvent, opts: { live?: boolean } = {}): void {
    const live = opts.live ?? false;
    switch (ev.kind) {
      case "version":
        this.version = ev.version;
        return;
      case "boundary":
        this.dropHeld();
        this.held = true;
        this.maybeNew = false;
        return;
      case "party":
        this.excluded.add(ev.name);
        if (this.activeName === ev.name) this.goHeld();
        return;
      case "received":
      case "lost":
      case "level":
        this.applyNamed(ev, live);
        return;
      case "area":
      case "points":
      case "npc":
        this.applyNameless(ev, live);
        break;
    }
  }

  /** Clears all log-derived state; keeps overrides and the pin. For onReplay. */
  resetEvidence(): void {
    this.chars = new Map();
    this.activeName = null;
    this.held = true;
    this.maybeNew = false;
    this.queue = [];
    this.excluded = new Set();
    this.version = null;
    this.excludedReceived = 0;
  }

  characters(): ReadonlyMap<string, CharacterState> {
    return this.chars;
  }

  active(): { name: string | null; held: boolean; pinned: string | null } {
    return { name: this.activeName, held: this.held, pinned: this.pinned };
  }

  pin(name: string | null): void {
    this.pinned = name;
  }

  setOverrides(all: Record<string, CharacterOverrides>): void {
    this.overridesByName = all;
  }

  overrides(): Record<string, CharacterOverrides> {
    return this.overridesByName;
  }

  questStatus(name: string, questId: string): QuestStatus {
    const ch = this.chars.get(name);
    if (!ch) return "locked";
    return questStatus(
      ch,
      this.overridesByName[name],
      this.index,
      this.compiled,
      questId,
    );
  }

  firedSteps(name: string, questId: string): string[] {
    const ch = this.chars.get(name);
    if (!ch) return [];
    return firedSteps(
      ch,
      this.overridesByName[name],
      this.index,
      this.compiled,
      questId,
    );
  }

  setItemOverride(
    name: string,
    key: ItemKey,
    patch: Partial<ItemOverrides>,
  ): void {
    const co = (this.overridesByName[name] ??= { items: {}, assign: {} });
    // An explicit `undefined` must not overwrite a stored field.
    const defined = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined),
    );
    co.items[key] = {
      done: null,
      skipped: false,
      ticks: [],
      ...co.items[key],
      ...defined,
    };
  }

  buffStatus(name: string, buffId: string): BuffStatus {
    const ch = this.chars.get(name);
    const buff = this.index.data.buffs.find((b) => b.id === buffId);
    if (!ch || !buff) return "ahead";
    return buffStatus(ch, this.overridesByName[name], this.index, buff);
  }

  /** Unassigned rewards that have no saved assignment. */
  unassigned(name: string): CharacterState["unassigned"] {
    const assigned = this.overridesByName[name]?.assign ?? {};
    return (this.chars.get(name)?.unassigned ?? []).filter(
      (u) => !(u.key in assigned),
    );
  }

  /** Saves the one-click choice as an override; null clears it. */
  assignUnassigned(name: string, key: string, buffId: string | null): void {
    const co = (this.overridesByName[name] ??= { items: {}, assign: {} });
    const ch = this.chars.get(name);
    if (buffId === null) {
      co.assign = Object.fromEntries(
        Object.entries(co.assign).filter(([k]) => k !== key),
      );
      if (ch)
        for (const [b, k] of [...ch.collected])
          if (k === key) ch.collected.delete(b);
    } else {
      co.assign[key] = buffId;
      // Applied in place; events already resolved after it are only re-judged
      // on the next replay.
      if (ch?.unassigned.some((u) => u.key === key))
        ch.collected.set(buffId, key);
    }
  }

  choicePick(name: string, group: string): string | null {
    const ch = this.chars.get(name);
    return ch ? choicePick(ch, group) : null;
  }

  /** Clears that item's overrides only. */
  resetItem(name: string, key: ItemKey): void {
    const co = this.overridesByName[name];
    if (co)
      co.items = Object.fromEntries(
        Object.entries(co.items).filter(([k]) => k !== key),
      );
  }

  stats(): { excludedReceived: number } {
    return { excludedReceived: this.excludedReceived };
  }

  snapshot(): EngineSnapshot {
    const byName = <T extends { 0: string }>(a: T, b: T) =>
      a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
    const characters = [...this.chars.values()]
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map((c) => ({
        name: c.name,
        cls: c.cls,
        level: c.level,
        area: c.area,
        campaignArea: c.campaignArea,
        visitedOtherThanFirst: c.visitedOtherThanFirst,
        evidence: [...c.evidence]
          .map(([k, v]): [string, string[]] => [k, [...v].sort()])
          .sort(byName),
        collected: [...c.collected].sort(byName),
        choice: [...c.choice].sort(byName),
        unassigned: c.unassigned.map((u) => ({ ...u })),
        routeIndex: c.routeIndex,
      }));
    return {
      characters,
      active: this.activeName,
      held: this.held,
      queued: this.queue.length,
      version: this.version,
      excludedReceived: this.excludedReceived,
      buffs: Object.fromEntries(
        characters.map((c) => [
          c.name,
          Object.fromEntries(
            this.index.data.buffs.map((b) => [
              b.id,
              this.buffStatus(c.name, b.id),
            ]),
          ),
        ]),
      ),
      choices: Object.fromEntries(
        characters.map((c) => [c.name, Object.fromEntries(c.choice)]),
      ),
      unassigned: Object.fromEntries(
        characters.map((c) => [c.name, this.unassigned(c.name)]),
      ),
      quests: Object.fromEntries(
        characters.map((c) => [
          c.name,
          Object.fromEntries(
            this.index.data.quests.map((q) => [
              q.id,
              this.questStatus(c.name, q.id),
            ]),
          ),
        ]),
      ),
    };
  }

  // --- routing ---------------------------------------------------------

  private goHeld(): void {
    this.held = true;
    this.maybeNew = false;
  }

  /** Held events that never got a name are dropped at the next boundary
   * (Decision 7). Task 7 counts the dropped `points` events as unattributed. */
  private dropHeld(): void {
    this.queue = [];
  }

  private applyNamed(ev: NamedEvent, live: boolean): void {
    if (this.excluded.has(ev.name)) {
      if (ev.kind === "received") this.excludedReceived++;
      return;
    }
    if (this.held) {
      this.nameActive(ev, live);
      return;
    }
    // Decision 4: a different name gets its own record; the active one stays.
    this.applyToCharacter(this.getOrCreate(ev.name), ev, live);
  }

  private nameActive(ev: NamedEvent, live: boolean): void {
    const existing = this.chars.get(ev.name);
    if (
      this.maybeNew &&
      existing &&
      (existing.visitedOtherThanFirst ||
        (ev.kind === "level" &&
          existing.level !== null &&
          ev.level < existing.level))
    ) {
      this.archive(existing);
    }
    const ch = this.getOrCreate(ev.name);
    this.activeName = ev.name;
    this.held = false;
    this.maybeNew = false;
    const queued = this.queue;
    this.queue = [];
    for (const q of queued) this.applyToCharacter(ch, q, live);
    this.applyToCharacter(ch, ev, live);
  }

  private applyNameless(ev: QuestLogEvent, live: boolean): void {
    // §6.5: a live pin receives everything, even while held.
    const pinned =
      live && this.pinned !== null && this.chars.has(this.pinned)
        ? this.pinned
        : null;
    if (this.held && pinned === null) {
      this.queue.push(ev);
      if (ev.kind === "area" && ev.code === this.index.firstArea)
        this.maybeNew = true;
      return;
    }
    const target = pinned ?? this.activeName;
    const ch = target === null ? undefined : this.chars.get(target);
    if (ch) this.applyToCharacter(ch, ev, live);
  }

  /** Same name reused: the old record moves to "<name> (earlier[ n])".
   * Overrides stay under the old key and are never moved (Decision 6). */
  private archive(old: CharacterState): void {
    const base = `${old.name} (earlier`;
    let n = 1;
    let name = `${base})`;
    while (this.chars.has(name)) name = `${base} ${++n})`;
    this.chars.delete(old.name);
    old.name = name;
    this.chars.set(name, old);
  }

  private getOrCreate(name: string): CharacterState {
    let ch = this.chars.get(name);
    if (!ch) {
      ch = newCharacter(name);
      this.chars.set(name, ch);
    }
    return ch;
  }

  /** The per-character update hook. Tasks 4-7 add evidence, buffs, route and
   * totals here; routing above never touches a record's fields. */
  private applyToCharacter(
    ch: CharacterState,
    ev: QuestLogEvent,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- `live` is used from Task 5 on
    live: boolean,
  ): void {
    switch (ev.kind) {
      case "level":
        ch.cls = ev.cls;
        ch.level = ev.level;
        break;
      case "area":
        ch.area = ev.code;
        if (this.index.areaAct(ev.code) !== null) {
          ch.campaignArea = ev.code;
          if (ev.code !== this.index.firstArea) ch.visitedOtherThanFirst = true;
        }
        break;
      default:
        break;
    }
    applyBuffEvent(ch, ev, this.index, this.overridesByName[ch.name]?.assign);
    applyEvidence(ch, ev, this.compiled);
  }
}
