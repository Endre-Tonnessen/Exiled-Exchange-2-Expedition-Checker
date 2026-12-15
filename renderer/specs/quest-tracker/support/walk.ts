// Scenario helper: a clean walk through one act on the real data. Enters every route
// edge of the act in order and receives each of the act's buffs in its first area,
// except `skipBuffs`; zones in `skipAreas` are not entered at all. A choice group
// receives its first option only (taking one option is the point of a group;
// scenarios that swap do so by hand).
// Origin: own test support, extracted from scenarios-act1.test.ts.
// Read notes/quest-tracker/SOURCES.md before updating.
import type { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import type { BuffDef, QuestData } from "@/web/quest-tracker/data/types";

export const WALK_NAME = "Testa";

export type WalkEra = "pre-1.0" | "1.0";

/**
 * What the game logs when a buff is taken. Points lines come in both eras. A text buff
 * logs its reward line before 1.0 and nothing on 1.0, except that a buff with a
 * stand-in gets the NPC line the data names (said in its area, so the walk enters it).
 */
export function receiveBuff(
  s: ScenarioLog,
  b: BuffDef,
  name = WALK_NAME,
  era: WalkEra = "pre-1.0",
): void {
  if (b.points)
    s.points(
      b.points.amount,
      b.points.pool === "passive" ? "Passive" : "Weapon Set Passive",
    );
  else if (era === "pre-1.0") s.receive(name, b.texts![0].text);
  else if (b.standIns?.length) {
    const standIn = b.standIns[0];
    s.enter(standIn.area).npc(standIn.speaker, standIn.text + "…");
  }
}

/** A buff's areas minus towns: what a walk must avoid for the buff to be missed. */
export function nonTownAreas(data: QuestData, b: BuffDef): string[] {
  return b.areas.filter((a) => data.areas[a]?.town !== true);
}

/** The buffs `walkAct` receives for an act (a choice group counts by its first option). */
export function walkedBuffs(data: QuestData, actId: string): BuffDef[] {
  const seenGroups = new Set<string>();
  return data.buffs.filter((b) => {
    if (b.act !== actId) return false;
    if (!b.choiceGroup) return true;
    if (seenGroups.has(b.choiceGroup)) return false;
    seenGroups.add(b.choiceGroup);
    return true;
  });
}

export function walkAct(
  log: ScenarioLog,
  data: QuestData,
  actId: string,
  opts: { skipBuffs?: string[]; skipAreas?: string[]; era?: WalkEra } = {},
): ScenarioLog {
  const skip = new Set(opts.skipBuffs ?? []);
  const skipAreas = new Set(opts.skipAreas ?? []);
  const buffs = walkedBuffs(data, actId);
  const zones = data.route.find((r) => r.act === actId)!.zones;
  const seen = new Set<string>();
  for (const z of zones) {
    if (skipAreas.has(z.area)) continue;
    log.enter(z.area);
    for (const b of buffs) {
      if (b.areas[0] === z.area && !seen.has(b.id) && !skip.has(b.id)) {
        seen.add(b.id);
        receiveBuff(log, b, WALK_NAME, opts.era);
      }
    }
  }
  return log;
}
