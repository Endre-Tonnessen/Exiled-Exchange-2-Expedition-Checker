// Header, character dropdown, version banner and total chips for the widget.
// Origin: own code. Nothing here names an act, a zone or a reward.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestEngine } from "../engine/engine";
import type { QuestIndex } from "../data/index";
import type { CharacterOption, HeaderVm, TotalChip, ViewInput } from "./types";

/** Records that are characters of this player: not party members (DECISIONS.md Phase 3,
 * decision 9), and not strangers in town. A stranger's level-up is logged in a town
 * (measured on 1.0: one `is now level` line in an act 5 town, no join line, since
 * towns don't log non-party joins), so its record never gets an area event of its own.
 * The engine keeps the record; the dropdown and the saved `known` list leave it out. */
export function listedNames(engine: QuestEngine): string[] {
  const excluded = engine.excludedNames();
  return [...engine.characters().values()]
    .filter((c) => !excluded.has(c.name) && c.area !== null)
    .map((c) => c.name);
}

function visibleNames(engine: QuestEngine, input: ViewInput): string[] {
  return listedNames(engine).filter((n) => !input.forgotten.includes(n));
}

/** The selection when it is still visible, else the engine's active character
 * when that is visible too; hidden names are never shown (DECISIONS.md Phase 3, decision 9), so
 * a forgotten or excluded active name gives null (an empty view). */
export function shownCharacter(
  engine: QuestEngine,
  input: ViewInput,
): string | null {
  const { selected } = input;
  const visible = visibleNames(engine, input);
  if (selected !== null && visible.includes(selected)) return selected;
  const active = engine.active().name;
  return active !== null && visible.includes(active) ? active : null;
}

export function characterOptions(
  engine: QuestEngine,
  input: ViewInput,
): CharacterOption[] {
  const { name: activeName, pinned } = engine.active();
  return visibleNames(engine, input)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((name) => ({
      name,
      active: name === activeName,
      pinned: name === pinned,
    }));
}

export function buildHeader(
  engine: QuestEngine,
  index: QuestIndex,
  name: string | null,
): HeaderVm {
  const ch = name === null ? undefined : engine.characters().get(name);
  if (name === null || !ch) {
    return {
      name: null,
      unsure: false,
      pinned: false,
      cls: null,
      act: null,
      zone: null,
      level: null,
      zoneLevel: null,
      underLevel: false,
    };
  }
  const { name: activeName, held, pinned } = engine.active();
  const area = ch.campaignArea;
  const actId = area === null ? null : index.areaAct(area);
  const act =
    actId === null
      ? null
      : (index.data.acts.find((a) => a.id === actId)?.name ?? null);
  const def = area === null ? undefined : index.data.areas[area];
  const zoneLevel = def?.level ?? null;
  return {
    name,
    // Doubt is about who is playing, so only the active character can be unsure.
    unsure: name === activeName && held && pinned === null,
    pinned: pinned === name,
    cls: ch.cls,
    act,
    zone: def?.name ?? null,
    level: ch.level,
    zoneLevel,
    underLevel: ch.level !== null && zoneLevel !== null && ch.level < zoneLevel,
  };
}

/** Set only when the log's game version is newer than the data's. */
export function versionBanner(
  engine: QuestEngine,
): { log: string; data: string } | null {
  const v = engine.versionCheck();
  return v.newer && v.log !== null ? { log: v.log, data: v.data } : null;
}

/** Overall row, kinds in buffs.json order; kinds with no campaign total are left out. */
export function totalChips(engine: QuestEngine, name: string): TotalChip[] {
  const all = engine.totals(name).all;
  return Object.entries(all)
    .filter(([, t]) => t.campaign > 0)
    .map(([kind, t]) => ({ kind, ...t }));
}

/** What the dropdown stores for a pick: null for the character being played, so the
 * view follows whoever plays next; any other name is kept until picked away from. */
export function selectionFor(engine: QuestEngine, name: string): string | null {
  return engine.active().name === name ? null : name;
}
