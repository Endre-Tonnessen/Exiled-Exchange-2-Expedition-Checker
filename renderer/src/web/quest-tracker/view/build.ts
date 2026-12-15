// Turns the quest engine's state into the plain QuestView the widget displays.
// Origin: own code. Nothing here names an act, a zone or a reward: labels come
// from the data files.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestEngine } from "../engine/engine";
import type { QuestIndex } from "../data/index";
import type { BuffDef } from "../data/types";
import {
  buildHeader,
  characterOptions,
  shownCharacter,
  totalChips,
  versionBanner,
} from "./header";
import {
  buffRows,
  markerIndex,
  nextObjective,
  objectiveRow,
  passesFilters,
  questRows,
  unassignedRows,
} from "./rows";
import type {
  BuffActVm,
  BuffRow,
  QuestView,
  RouteZoneVm,
  ViewInput,
} from "./types";

/** A choice group counts once, as in the totals: collected if its pick is,
 * missed if no option was taken and every one is missed, unconfirmed if
 * none was taken and one could still have been (the log can't tell). */
function actCounts(rows: BuffRow[], buffs: BuffDef[]) {
  // By id, not position: a pick-unknown group is one row for several buffs.
  const groupOf = new Map(buffs.map((b) => [b.id, b.choiceGroup]));
  const unit = new Map<string, BuffRow[]>();
  for (const r of rows) {
    const g = groupOf.get(r.id) ?? `\0${r.id}`;
    unit.set(g, [...(unit.get(g) ?? []), r]);
  }
  let collected = 0;
  let missed = 0;
  let unconfirmed = 0;
  for (const group of unit.values()) {
    if (group.some((r) => r.status === "collected")) collected++;
    else if (group.every((r) => r.status === "missed")) missed++;
    else if (group.some((r) => r.status === "unconfirmed")) unconfirmed++;
  }
  return { collected, total: unit.size, unconfirmed, missed };
}

/** Missed rows for the compact list. Like actCounts, a choice group is one unit:
 * taking one option leaves the others "not taken", not missed. */
function missedRows(rows: BuffRow[], buffs: BuffDef[]): BuffRow[] {
  const groupOf = new Map(buffs.map((b) => [b.id, b.choiceGroup]));
  const taken = new Set(
    rows
      .filter((r) => r.status === "collected")
      .map((r) => groupOf.get(r.id))
      .filter((g) => g !== undefined),
  );
  return rows.filter((r) => {
    const g = groupOf.get(r.id);
    return r.status === "missed" && !(g !== undefined && taken.has(g));
  });
}

function buffActs(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
): BuffActVm[] {
  return index.data.acts.flatMap((a) => {
    const buffs = index.data.buffs.filter((b) => b.act === a.id);
    if (buffs.length === 0) return [];
    const rows = buffRows(engine, index, name, buffs);
    const n = actCounts(rows, buffs);
    return [{ id: a.id, name: a.name, ...n, finished: n.collected === n.total, rows }];
  });
}

function routeZones(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  input: ViewInput,
  actId: string,
): RouteZoneVm[] {
  const marker = markerIndex(engine, name);
  const hasMarker = engine.characters().get(name)?.routeIndex != null;
  const zones = new Map(
    index.data.route.flatMap((r) => r.zones).map((z) => [z.id, z]),
  );
  return index.edges
    .filter((e) => e.act === actId)
    .map((e) => ({
      id: e.zoneId,
      area: e.area,
      name: index.data.areas[e.area]?.name ?? e.area,
      level: index.data.areas[e.area]?.level ?? null,
      // No area event yet: nothing has been reached, so nothing is "here".
      state: !hasMarker
        ? "ahead"
        : e.index < marker
          ? "done"
          : e.index === marker
            ? "here"
            : "ahead",
      objectives: (zones.get(e.zoneId)?.objectives ?? [])
        .filter((o) => passesFilters(o, input.settings))
        .map((o) => objectiveRow(engine, index, name, o)),
    }));
}

/** The first ahead buff in route order: the earliest route position of its areas. */
function comingBuff(rows: BuffRow[], index: QuestIndex): BuffRow | null {
  const pos = (id: string): number => {
    const areas = index.data.buffs.find((b) => b.id === id)?.areas ?? [];
    const at = index.edges
      .filter((e) => areas.includes(e.area))
      .map((e) => e.index);
    return at.length === 0 ? Infinity : Math.min(...at);
  };
  let best: BuffRow | null = null;
  let bestPos = Infinity;
  for (const r of rows) {
    const p = r.status === "ahead" ? pos(r.id) : Infinity;
    if (p < bestPos) {
      best = r;
      bestPos = p;
    }
  }
  return best;
}

export function buildView(
  engine: QuestEngine,
  index: QuestIndex,
  input: ViewInput,
): QuestView {
  const name = shownCharacter(engine, input);
  const header = buildHeader(engine, index, name);
  const base = {
    character: name,
    header,
    characters: characterOptions(engine, input),
    banner: versionBanner(engine),
  };
  if (name === null || !engine.characters().has(name)) {
    return {
      ...base,
      character: null,
      totals: [],
      compact: { next: null, missed: [], coming: null },
      buffActs: [],
      route: { act: null, zones: [] },
      quests: [],
      unassigned: [],
      jump: null,
    };
  }

  const acts = buffActs(engine, index, name);
  const allRows = acts.flatMap((a) => a.rows);
  const actId = index.edges[markerIndex(engine, name)]?.act ?? null;
  const offer = engine.jumpOffer(name);
  return {
    ...base,
    totals: totalChips(engine, name),
    compact: {
      next: nextObjective(engine, index, name, input.settings),
      missed: missedRows(allRows, index.data.buffs),
      coming: comingBuff(allRows, index),
    },
    buffActs: acts,
    route: {
      act:
        index.data.acts.find((a) => a.id === actId)?.name ?? null,
      zones: actId === null ? [] : routeZones(engine, index, name, input, actId),
    },
    quests: questRows(engine, index, name, actId),
    unassigned: unassignedRows(engine, index, name),
    jump: offer ? { count: offer.objectives.length } : null,
  };
}
