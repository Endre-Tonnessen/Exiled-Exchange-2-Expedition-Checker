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
  actRows,
  markerIndex,
  nextObjective,
  objectiveRow,
  passesFilters,
  questRows,
  statusVm,
  unassignedRows,
} from "./rows";
import type {
  BuffActVm,
  BuffRow,
  QuestView,
  RouteZoneVm,
  ViewInput,
} from "./types";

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
    // Each row is one unit: a choice group or a merged points pair counts once.
    const rows = actRows(engine, index, name, buffs);
    const count = (s: BuffRow["status"]) => rows.filter((r) => r.status === s).length;
    const collected = count("collected");
    const unconfirmed = count("unconfirmed");
    const done = collected + unconfirmed;
    return [
      {
        id: a.id,
        name: a.name,
        collected,
        done,
        total: rows.length,
        unconfirmed,
        missed: count("missed"),
        finished: done === rows.length,
        rows,
      },
    ];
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
      status: { missed: [], next: null, after: [], moreInAct: 0, campaignDone: false },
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
    status: statusVm(allRows, index),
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
