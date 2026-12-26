// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Synthetic client-log scenarios for the widget's dev mode, built on ScenarioLog.
// Origin: written for this fork from the Act 1 engine scenarios; names and lines are
// invented. Ids (areas, buffs) come from the loaded data, never hard-coded.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { BuffDef, QuestData } from "../data/types";
import { ScenarioLog } from "./scenario";

export interface DevScenario {
  id: string;
  title: string;
  build(data: QuestData): string[];
}

const HERO = "Testa";
const RIVAL = "Brannoch";
const PARTY = "Mira Vale";

const start = (name = HERO) => new ScenarioLog().launch().levelUp(name, "Witch", 1);
const zones = (d: QuestData) => d.route[0].zones;
const firstActBuffs = (d: QuestData) => d.buffs.filter((b) => b.act === d.route[0].act);

function receiveBuff(s: ScenarioLog, name: string, b: BuffDef) {
  if (b.points)
    s.points(b.points.amount, b.points.pool === "passive" ? "Passive" : "Weapon Set Passive");
  else s.receive(name, b.texts![0].text);
}

/** Walks the first `zones` zones (default all) of one route act in order, receiving each
 * buff in the area it belongs to. A choice group receives its first option only, as the
 * specs' walkAct does: taking one option is the point of a group. */
function walkRouteAct(
  s: ScenarioLog,
  d: QuestData,
  name: string,
  actAt: number, // index into `d.route`
  opts: { skip?: string; skipAreas?: string[]; zones?: number } = {},
) {
  const act = d.route[actAt];
  const buffs = d.buffs.filter((b) => b.act === act.act);
  const seen = new Set<string>();
  for (const z of act.zones.slice(0, opts.zones ?? act.zones.length)) {
    if (opts.skipAreas?.includes(z.area)) continue;
    s.enter(z.area);
    for (const b of buffs) {
      const key = b.choiceGroup ?? b.id;
      if (b.id !== opts.skip && b.areas[0] === z.area && !seen.has(key)) {
        seen.add(key);
        receiveBuff(s, name, b);
      }
    }
  }
}

/** Walks the first act's zones in order, receiving each buff in the area it belongs to. */
function walkFirstAct(s: ScenarioLog, d: QuestData, name: string, skip?: string) {
  walkRouteAct(s, d, name, 0, { skip });
}

export const DEV_SCENARIOS: DevScenario[] = [
  {
    id: "clean-act1",
    title: "Clean Act 1",
    build(d) {
      const s = start();
      walkFirstAct(s, d, HERO);
      return s.lines();
    },
  },
  {
    id: "two-characters",
    title: "Two characters alternating",
    build(d) {
      const z = zones(d);
      const s = start().enter(z[0].area).enter(z[1].area);
      s.levelUp(RIVAL, "Ranger", 1).enter(z[0].area);
      s.levelUp(HERO, "Witch", 2).enter(z[2].area);
      s.levelUp(RIVAL, "Ranger", 2).enter(z[1].area);
      return s.lines();
    },
  },
  {
    id: "party-member",
    title: "A party member levelling",
    build(d) {
      const z = zones(d);
      const s = start().enter(z[0].area).enter(z[1].area);
      s.partyJoin(PARTY).levelUp(PARTY, "Mercenary", 4).levelUp(PARTY, "Mercenary", 5);
      s.noise().levelUp(HERO, "Witch", 2).partyLeave(PARTY);
      return s.lines();
    },
  },
  {
    id: "relog",
    title: "Relog mid-zone",
    build(d) {
      const z = zones(d);
      const s = start().enter(z[0].area).enter(z[1].area).enter(z[2].area);
      s.relog().enter(z[2].area);
      return s.lines();
    },
  },
  {
    id: "unknown-code",
    title: "Unknown area code",
    build(d) {
      const z = zones(d);
      return start().enter(z[0].area).enter(z[1].area).enter("G1_999").lines();
    },
  },
  {
    id: "missed-buff",
    title: "Missed buff after entering Act 2",
    build(d) {
      const missed = d.buffs.find((b) => b.kind === "spirit" && b.act === d.acts[0].id)!;
      const area2 = Object.entries(d.areas).find(([, a]) => a.act === d.acts[1].id)![0];
      const s = start();
      walkFirstAct(s, d, HERO, missed.id);
      return s.enter(area2).lines();
    },
  },
  {
    id: "same-points",
    title: "Identical +2 points in different areas",
    build(d) {
      const pts = firstActBuffs(d).filter(
        (b) => b.points?.pool === "passive" && b.points.amount === 2,
      );
      const s = start();
      for (const b of pts) {
        s.enter(b.areas[0]);
        receiveBuff(s, HERO, b);
      }
      return s.lines();
    },
  },
  {
    // The README's quest tracker images (renderer/scripts/readme-images.mjs): one view
    // that shows collected, missed, here and ahead at once.
    id: "showcase",
    title: "README showcase (mid Act 2)",
    build(d) {
      const missed = d.buffs.find((b) => b.kind === "spirit" && b.act === d.acts[0].id)!;
      // The data's own game version, so no "log is newer than the data" banner.
      const s = new ScenarioLog().launch(d.gameVersion).levelUp(HERO, "Witch", 1);
      // Its zones are never entered (towns aside), so it is missed on either log era;
      // skipping only its reward line would be unconfirmed on 1.0 (DESIGN_1_0 §5.1).
      const skipAreas = missed.areas.filter((a) => d.areas[a]?.town !== true);
      walkRouteAct(s, d, HERO, 0, { skip: missed.id, skipAreas });
      s.levelUp(HERO, "Witch", 14);
      walkRouteAct(s, d, HERO, 1, { zones: Math.ceil(d.route[1].zones.length / 2) });
      return s.levelUp(HERO, "Witch", 22).lines();
    },
  },
  {
    // README image 2: a finished Act 1 at a believable level (clean-act1 stays at level 1),
    // so the panel shows "Nothing missed" and Act 2 ahead.
    id: "showcase-clean",
    title: "README showcase (clean Act 1 done)",
    build(d) {
      const s = new ScenarioLog().launch(d.gameVersion).levelUp(HERO, "Witch", 1);
      walkFirstAct(s, d, HERO);
      return s.levelUp(HERO, "Witch", 12).lines();
    },
  },
];
