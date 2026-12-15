// Row builders for the quest widget: buff, objective, quest and unassigned rows
// from the engine's answers. Plain data; the Vue components only display it.
// Origin: own code. Nothing here names an act, a zone or a reward: labels come
// from the data files.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestEngine } from "../engine/engine";
import { isStandInKey, type BuffStatus } from "../engine/buffs";
import type { QuestIndex } from "../data/index";
import type { BuffDef, RouteObjective } from "../data/types";
import type {
  BuffLabel,
  BuffRow,
  StatusVm,
  CompactVm,
  Confirm,
  ObjectiveRow,
  QuestRow,
  UnassignedVm,
  ViewSettings,
} from "./types";

/**
 * How a collected buff got that way: "hand" for a done override or a saved
 * assignment (the player said so), "inferred" for a stand-in line (DESIGN_1_0 §5.2:
 * the line, not a reward line, proved it), "log" when a reward or points line said
 * so, null when it isn't collected. Hand wins: an assignment also sits in `collected`.
 */
export function buffConfirm(
  engine: QuestEngine,
  name: string,
  buffId: string,
): Confirm {
  if (engine.buffStatus(name, buffId) !== "collected") return null;
  const ov = engine.overrides()[name];
  if (ov?.items[`buff:${buffId}`]?.done === true) return "hand";
  const ch = engine.characters().get(name);
  if (ch?.unassigned.some((u) => ov?.assign[u.key] === buffId)) return "hand";
  if (engine.optionPickUnknown(name, buffId)) return "inferred";
  const key = ch?.collected.get(buffId);
  if (key === undefined) return null;
  return isStandInKey(key) ? "inferred" : "log";
}

function areaName(index: QuestIndex, code: string): string {
  return index.data.areas[code]?.name ?? code;
}

export function buffRow(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  buff: BuffDef,
): BuffRow {
  const status = engine.buffStatus(name, buff.id);
  return {
    id: buff.id,
    text: buff.texts?.[0]?.text ?? null,
    kind: buff.kind,
    amount: buff.amount,
    where: buff.areas.map((a) => areaName(index, a)).join(", "),
    source: buff.source,
    status,
    confirm: buffConfirm(engine, name, buff.id),
    choice: buff.choiceGroup !== undefined,
    goBack:
      status === "missed" && buff.areas.length > 0
        ? areaName(index, buff.areas[0])
        : null,
    oneOf: null,
    ids: [buff.id],
    also: [],
    options: null,
    act: index.data.acts.find((a) => a.id === buff.act)?.name ?? buff.act,
  };
}

const label = (b: BuffDef): BuffLabel => ({
  text: b.texts?.[0]?.text ?? null,
  kind: b.kind,
  amount: b.amount,
});

/** One status for a row standing for several buffs. Taking any option takes the
 * group; it is missed only when every option is (same rule as the totals). */
function unitStatus(ss: BuffStatus[]): BuffStatus {
  if (ss.includes("collected")) return "collected";
  if (ss.includes("unconfirmed")) return "unconfirmed";
  if (ss.includes("here")) return "here";
  if (ss.every((s) => s === "missed")) return "missed";
  return "ahead";
}

/** A choice group as one row, labelled by its pick (else its first option), with every
 * option listed so a click can pick one: it must never pick on its own (DESIGN_UI §5.3). */
function choiceRow(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  group: string,
): BuffRow {
  const opts = index.data.buffs.filter((o) => o.choiceGroup === group);
  const rows = opts.map((o) => buffRow(engine, index, name, o));
  const ov = engine.overrides()[name];
  const pick = engine.choicePick(name, group);
  const options = opts.map((o) => {
    const hand = ov?.items[`buff:${o.id}`]?.done;
    return { ...label(o), id: o.id, picked: hand === true || (hand !== false && pick === o.id) };
  });
  const status = unitStatus(rows.map((r) => r.status));
  const shown = rows.find((r) => options.find((o) => o.picked)?.id === r.id) ?? rows[0];
  return {
    ...shown,
    status,
    confirm: rows.find((r) => r.confirm !== null)?.confirm ?? null,
    goBack: status === "missed" ? rows[0].goBack : null,
    oneOf: engine.groupPickUnknown(name, group) ? opts.map(label) : null,
    ids: opts.map((o) => o.id),
    options,
  };
}

const sameAreas = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x) => b.includes(x));

/**
 * The one screen's rows for `buffs` (one act's, in play order): a choice group is one
 * row at its first option's place; two points buffs of one quest (same source and
 * areas, e.g. +2 passives and +2 weapon-set) merge into one row — only while their
 * statuses agree, so merging never hides a miss (DESIGN_UI §5.3).
 */
export function actRows(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  buffs: BuffDef[],
): BuffRow[] {
  const out: { row: BuffRow; def: BuffDef }[] = [];
  const shown = new Set<string>();
  for (const b of buffs) {
    const g = b.choiceGroup;
    if (g !== undefined) {
      if (shown.has(g)) continue;
      shown.add(g);
      out.push({ row: choiceRow(engine, index, name, g), def: b });
      continue;
    }
    const row = buffRow(engine, index, name, b);
    const prev = out[out.length - 1];
    if (
      prev &&
      prev.row.options === null &&
      prev.row.also.length === 0 &&
      prev.def.points &&
      b.points &&
      prev.def.source === b.source &&
      sameAreas(prev.def.areas, b.areas) &&
      prev.row.status === row.status
    ) {
      prev.row = { ...prev.row, ids: [...prev.row.ids, b.id], also: [label(b)] };
      continue;
    }
    out.push({ row, def: b });
  }
  return out.map((x) => x.row);
}

/** Missed and Next from the rows (DESIGN_UI §5.2). Next is the row the character is at,
 * else the first ahead row in route order: the earliest route position of its areas.
 * The rows after it start from its position, so a buff passed by stays in the list
 * but is not offered as "next". */
export function statusVm(rows: BuffRow[], index: QuestIndex): StatusVm {
  const edgeAt = new Map<string, number>();
  for (const e of index.edges)
    edgeAt.set(e.area, Math.min(edgeAt.get(e.area) ?? Infinity, e.index));
  const areasOf = new Map(index.data.buffs.map((b) => [b.id, b.areas]));
  const pos = (r: BuffRow) =>
    Math.min(
      Infinity,
      ...r.ids.flatMap((id) => (areasOf.get(id) ?? []).map((a) => edgeAt.get(a) ?? Infinity)),
    );
  const byRoute = rows
    .map((r, i) => ({ r, i, p: pos(r) }))
    .sort((a, b) => a.p - b.p || a.i - b.i);
  const missed = rows.filter((r) => r.status === "missed");
  const next =
    rows.find((r) => r.status === "here") ??
    byRoute.find((x) => x.r.status === "ahead")?.r ??
    null;
  if (next === null)
    return { missed, next: null, after: [], moreInAct: 0, campaignDone: true };
  const from = pos(next);
  const rest = byRoute
    .filter((x) => x.r !== next && x.r.status === "ahead" && x.p >= from)
    .map((x) => x.r);
  return {
    missed,
    next,
    after: rest.slice(0, 2),
    moreInAct: rest.slice(2).filter((r) => r.act === next.act).length,
    campaignDone: false,
  };
}

/**
 * Rows for `buffs`, in order, except that a choice group a stand-in proved with the
 * pick unknown becomes one row at its first option's place, listing every option of
 * the group: one ✔ for the group, not one per option (DESIGN_1_0 §5.1).
 */
export function buffRows(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  buffs: BuffDef[],
): BuffRow[] {
  const shown = new Set<string>();
  return buffs.flatMap((b) => {
    const g = b.choiceGroup;
    if (g === undefined || !engine.groupPickUnknown(name, g))
      return [buffRow(engine, index, name, b)];
    if (shown.has(g)) return [];
    shown.add(g);
    const oneOf = index.data.buffs
      .filter((o) => o.choiceGroup === g)
      .map((o) => ({ text: o.texts?.[0]?.text ?? null, kind: o.kind, amount: o.amount }));
    return [{ ...buffRow(engine, index, name, b), oneOf }];
  });
}

export function objectiveRow(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  o: RouteObjective,
): ObjectiveRow {
  const byId = new Map(index.data.buffs.map((b) => [b.id, b]));
  return {
    id: o.id,
    text: o.text,
    done: engine.routeObjectiveDone(name, o.id),
    optional: o.optional === true,
    league: o.league === true,
    buffs: buffRows(
      engine,
      index,
      name,
      (o.buffs ?? []).flatMap((id) => {
        const b = byId.get(id);
        return b ? [b] : [];
      }),
    ),
  };
}

export function passesFilters(
  o: RouteObjective,
  settings: ViewSettings,
): boolean {
  return (
    (settings.showOptional || o.optional !== true) &&
    (settings.showLeague || o.league !== true)
  );
}

/** The marker's edge index; a character with no area event yet sits at the start. */
export function markerIndex(engine: QuestEngine, name: string): number {
  return engine.characters().get(name)?.routeIndex ?? 0;
}

/** The first objective from the marker's zone on that isn't done and passes the
 * filters (DECISIONS.md Phase 3, decision 7). */
export function nextObjective(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  settings: ViewSettings,
): CompactVm["next"] {
  for (const e of index.edges.slice(markerIndex(engine, name))) {
    const zone = index.data.route
      .flatMap((r) => r.zones)
      .find((z) => z.id === e.zoneId);
    for (const o of zone?.objectives ?? []) {
      if (!passesFilters(o, settings) || engine.routeObjectiveDone(name, o.id))
        continue;
      return { ...objectiveRow(engine, index, name, o), zone: areaName(index, e.area) };
    }
  }
  return null;
}

export function questRows(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
  actId: string | null,
): QuestRow[] {
  if (actId === null) return [];
  const ov = engine.overrides()[name];
  return index.data.quests
    .filter((q) => q.act === actId)
    .map((q) => {
      const status = engine.questStatus(name, q.id);
      return {
        id: q.id,
        name: q.name,
        status,
        worth: q.worth,
        worthReason: q.worth_reason ?? null,
        // A done override is the player's word; otherwise done came from the log.
        confirm:
          status !== "done"
            ? null
            : ov?.items[`quest:${q.id}`]?.done === true
              ? "hand"
              : "log",
      };
    });
}

/** Unassigned rewards that some uncollected buff of the same act could take;
 * one with no candidate isn't shown (DECISIONS.md Phase 3, decision 10). */
export function unassignedRows(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
): UnassignedVm[] {
  return engine.unassigned(name).flatMap((u) => {
    const candidates = index.data.buffs
      .filter(
        (b) =>
          b.act === u.act &&
          engine.buffStatus(name, b.id) !== "collected" &&
          ((u.text !== undefined && b.texts?.some((t) => t.text === u.text)) ||
            (u.points !== undefined &&
              b.points?.pool === u.points.pool &&
              b.points.amount === u.points.amount)),
      )
      .map((b) => buffRow(engine, index, name, b));
    if (candidates.length === 0) return [];
    return [
      {
        key: u.key,
        act: u.act,
        text: u.text ?? null,
        points: u.points ?? null,
        candidates,
      },
    ];
  });
}
