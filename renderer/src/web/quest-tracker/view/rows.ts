// Row builders for the quest widget: buff, objective, quest and unassigned rows
// from the engine's answers. Plain data; the Vue components only display it.
// Origin: own code. Nothing here names an act, a zone or a reward: labels come
// from the data files.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestEngine } from "../engine/engine";
import { isStandInKey } from "../engine/buffs";
import type { QuestIndex } from "../data/index";
import type { BuffDef, RouteObjective } from "../data/types";
import type {
  BuffRow,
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
