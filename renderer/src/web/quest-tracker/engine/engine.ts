// The quest engine: routes log events to per-character records (DESIGN.md §6).
// Origin: own code; attribution rules from DESIGN §6 and DECISIONS.md
// Phase 2, decisions 3, 4, 5, 7 (bare "Decision N" below means that list).
// Status, buffs, route and drift are added through `applyToCharacter`.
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
  groupPickUnknown,
  type BuffStatus,
} from "./buffs";
import { matchArea } from "./route";
import { DriftTracker, type Drift } from "./drift";
import {
  computeTotals,
  pickUnknownTotals,
  versionCheck,
  type Totals,
} from "./totals";
import { classifyUnparsed } from "../log/marker-check";
import { isEarlyAccess } from "../data/version";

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
  visited: string[];
  furthestAct: number;
  provenGroups: string[];
  earlyAccess: boolean;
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
  drift: Drift;
  versionCheck: { log: string | null; data: string; newer: boolean };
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
  private driftTracker = new DriftTracker();
  private overridesByName: Record<string, CharacterOverrides> = {};

  // Live-only (Decision 10): never in snapshot(), cleared on the next area event.
  private offers = new Map<
    string,
    { from: number; to: number; objectives: string[] }
  >();

  private undoJumps = new Map<string, [ItemKey, ItemOverrides | undefined][]>();

  private readonly compiled: Map<string, CompiledSignal[]>;

  constructor(data: QuestData) {
    this.index = indexQuestData(data);
    this.compiled = new Map(data.quests.map((q) => [q.id, compileSignals(q)]));
  }

  /** Parses with the data's speakers; unparsed system-shaped lines count as
   * parser failures. */
  applyLines(lines: string[], opts: { live?: boolean } = {}): void {
    for (const line of lines) {
      const ev = parseLine(line, this.index.speakers);
      if (ev) this.apply(ev, opts);
      else if (classifyUnparsed(line) === "failure")
        this.driftTracker.parserFailure(this.version);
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
        // Counted here, not per character, so attribution can't hide or repeat it.
        if (ev.kind === "area" && this.index.areaAct(ev.code) === null)
          this.driftTracker.unknownCode(this.version, ev.code);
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
    this.driftTracker.clear();
    this.offers = new Map();
    this.undoJumps = new Map();
  }

  characters(): ReadonlyMap<string, CharacterState> {
    return this.chars;
  }

  active(): { name: string | null; held: boolean; pinned: string | null } {
    return { name: this.activeName, held: this.held, pinned: this.pinned };
  }

  /** Names seen as party members; their lines never reach a record of their own. */
  excludedNames(): ReadonlySet<string> {
    return this.excluded;
  }

  pin(name: string | null): void {
    this.pinned = name;
  }

  /** Call before the replay: saved assignments take effect at event time only
   * during apply, so setting them after a replay doesn't re-resolve later events. */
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

  /** A stand-in proved the group but nothing names its pick (DESIGN_1_0 §5.1). */
  groupPickUnknown(name: string, group: string): boolean {
    const ch = this.chars.get(name);
    return ch
      ? groupPickUnknown(ch, this.overridesByName[name], this.index, group)
      : false;
  }

  /** The buff is an option of a group whose pick is unknown (groupPickUnknown). */
  optionPickUnknown(name: string, buffId: string): boolean {
    const group = this.index.data.buffs.find((b) => b.id === buffId)?.choiceGroup;
    return group !== undefined && this.groupPickUnknown(name, group);
  }

  /** Proven groups with the pick unknown, per act and `all`; apart from totals(),
   * which can't put them under a kind. */
  pickUnknown(name: string): Record<string, number> {
    return pickUnknownTotals(this.index, (g) => this.groupPickUnknown(name, g));
  }

  /** Clears that item's overrides only. */
  resetItem(name: string, key: ItemKey): void {
    const co = this.overridesByName[name];
    if (co)
      co.items = Object.fromEntries(
        Object.entries(co.items).filter(([k]) => k !== key),
      );
  }

  /** Collected, so-far and campaign sums per act and `all`, by buff kind. */
  totals(name: string): Totals {
    const ch = this.chars.get(name);
    const act =
      ch?.campaignArea == null ? null : this.index.areaAct(ch.campaignArea);
    return computeTotals(
      this.index,
      (id) => this.buffStatus(name, id),
      (g) => this.choicePick(name, g),
      (g) => this.groupPickUnknown(name, g),
      act,
      this.version,
    );
  }

  versionCheck(): { log: string | null; data: string; newer: boolean } {
    return versionCheck(this.version, this.index.data.gameVersion);
  }

  drift(): Drift {
    return this.driftTracker.result();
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
        visited: [...c.visited].sort(),
        furthestAct: c.furthestAct,
        provenGroups: [...c.provenGroups].sort(),
        earlyAccess: c.earlyAccess,
      }));
    return {
      characters,
      active: this.activeName,
      held: this.held,
      queued: this.queue.length,
      version: this.version,
      excludedReceived: this.excludedReceived,
      drift: this.drift(),
      versionCheck: this.versionCheck(),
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
   * (Decision 7); dropped `points` events count as unattributed points. */
  private dropHeld(): void {
    for (const q of this.queue)
      if (q.kind === "points") this.driftTracker.unattributed(this.version);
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

  /** Moves the marker; a live forward jump of more than one edge makes an
   * offer for the skipped, unticked, non-optional objectives (Decision 10). */
  private updateRoute(ch: CharacterState, code: string, live: boolean): void {
    this.offers.delete(ch.name);
    const to = matchArea(this.index, ch.routeIndex, code);
    if (to === null) return;
    // Undo lives until the marker moves; a hideout portal doesn't end it.
    this.undoJumps.delete(ch.name);
    const from = ch.routeIndex;
    ch.routeIndex = to;
    if (!live || from === null || to - from <= 1) return;
    const objectives: string[] = [];
    for (const e of this.index.edges.slice(from + 1, to)) {
      const zone = this.zoneOf(e.zoneId);
      for (const o of zone?.objectives ?? [])
        if (!o.optional && !this.routeObjectiveDone(ch.name, o.id))
          objectives.push(o.id);
    }
    if (objectives.length > 0)
      this.offers.set(ch.name, { from, to, objectives });
  }

  private zoneOf(zoneId: string) {
    for (const r of this.index.data.route)
      for (const z of r.zones) if (z.id === zoneId) return z;
    return undefined;
  }

  /** The live-only jump-ahead offer; null when none. */
  jumpOffer(
    name: string,
  ): { from: number; to: number; objectives: string[] } | null {
    return this.offers.get(name) ?? null;
  }

  /** Ticks the offered objectives; `undoJump` restores the earlier overrides. */
  acceptJump(name: string): void {
    const offer = this.offers.get(name);
    if (!offer) return;
    const items = (this.overridesByName[name] ??= { items: {}, assign: {} })
      .items;
    const prev = offer.objectives.map(
      (id): [ItemKey, ItemOverrides | undefined] => {
        const key: ItemKey = `route:${id}`;
        const old = items[key];
        return [key, old && { ...old, ticks: [...old.ticks] }];
      },
    );
    for (const id of offer.objectives)
      this.setItemOverride(name, `route:${id}`, { done: true });
    this.undoJumps.set(name, prev);
    this.offers.delete(name);
  }

  undoJump(name: string): void {
    const prev = this.undoJumps.get(name);
    const co = this.overridesByName[name];
    if (!prev || !co) return;
    const undone = new Set(prev.map(([k]) => k));
    co.items = Object.fromEntries(
      Object.entries(co.items).filter(([k]) => !undone.has(k as ItemKey)),
    );
    for (const [key, old] of prev) if (old) co.items[key] = old;
    this.undoJumps.delete(name);
  }

  /** Override only: the log doesn't tick objectives in Phase 2. */
  routeObjectiveDone(name: string, objectiveId: string): boolean {
    return (
      this.overridesByName[name]?.items[`route:${objectiveId}`]?.done === true
    );
  }

  /** The per-character update hook. Tasks 4-7 add evidence, buffs, route and
   * totals here; routing above never touches a record's fields. */
  private applyToCharacter(
    ch: CharacterState,
    ev: QuestLogEvent,
    live: boolean,
  ): void {
    // The version in force when the event is applied (held events: when a name
    // arrives, normally under the same version since a launch is also a boundary).
    ch.earlyAccess = this.version !== null && isEarlyAccess(this.version);
    switch (ev.kind) {
      case "level":
        ch.cls = ev.cls;
        ch.level = ev.level;
        break;
      case "area": {
        this.updateRoute(ch, ev.code, live);
        ch.area = ev.code;
        const act = this.index.areaAct(ev.code);
        if (act !== null) {
          ch.campaignArea = ev.code;
          if (ev.code !== this.index.firstArea) ch.visitedOtherThanFirst = true;
          ch.visited.add(ev.code);
          ch.furthestAct = Math.max(
            ch.furthestAct,
            this.index.actOrder.get(act) ?? -1,
          );
        }
        break;
      }
      default:
        break;
    }
    const out = applyBuffEvent(
      ch,
      ev,
      this.index,
      this.overridesByName[ch.name]?.assign,
    );
    if (out?.drift === "no-text-match")
      this.driftTracker.unmatchedText(this.version, out.text);
    else if (out?.drift === "unassigned-points")
      this.driftTracker.unattributed(this.version);
    applyEvidence(ch, ev, this.compiled);
  }
}
