// Act 6 scenarios on the real data files (quest tracker 1.0, Task 7). Ids come from the
// committed JSON; buffs are found by area, zones by area code. Origin: written for this
// fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { buildView } from "@/web/quest-tracker/view/build";
import type { QuestData } from "@/web/quest-tracker/data/types";
import { loadQuestDataFromDisk } from "./support/disk-data";
import { walkAct } from "./support/walk";

let data: QuestData;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
});

const NAME = "Testa";
const ACT6 = "act6";
const start = () => new ScenarioLog().launch("1.0.0").levelUp(NAME, "Witch", 1);
const replay = (s: ScenarioLog) => {
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
};
const walkTo6 = (opts: { skipAreas?: string[] } = {}) => {
  let s = start();
  for (const act of data.acts.slice(0, 5)) s = walkAct(s, data, act.id, { era: "1.0" });
  return walkAct(s, data, ACT6, { era: "1.0", ...opts });
};
const view = (e: QuestEngine) =>
  buildView(e, indexQuestData(data), {
    selected: null,
    forgotten: [],
    settings: { showOptional: true, showLeague: true, collapseFinished: false },
  });
const pair = (first: string) =>
  data.buffs.filter((b) => b.act === ACT6 && b.points && b.areas[0] === first);
const grant = (s: ScenarioLog) => s.points(2, "Passive").points(2, "Weapon Set Passive");

describe("Act 6 scenarios (real data)", () => {
  it("clean Act 6: both pairs collect, no drift", () => {
    const e = replay(walkTo6());
    const oriana = pair("G6_5");
    expect(oriana).toHaveLength(2);
    for (const b of oriana) expect(e.buffStatus(NAME, b.id), b.id).toBe("collected");
    // The walk grants the Beast's pair in G6_6_2; the real game lands it in the endgame
    // town, which the next test covers.
    const beast = pair("G6_6_2");
    expect(beast).toHaveLength(2);
    for (const b of beast) expect(e.buffStatus(NAME, b.id), b.id).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
    expect(view(e).buffActs.find((a) => a.id === ACT6)!.missed).toBe(0);
    for (const d of Object.values(e.snapshot().drift)) {
      expect(d.unknownCodes).toEqual({});
      expect(d.unattributedPoints).toBe(0);
      expect(d.parserFailures).toBe(0);
    }
    const zones = data.route.find((r) => r.act === ACT6)!.zones;
    expect(e.characters().get(NAME)?.area).toBe(zones[zones.length - 1].area);
  });

  it("Oriana's pair that lands in Doryani's Dream after leaving her dream collects", () => {
    // Owner's 1.0 log: G6_5, G6_6_1, then G6_3, then the points line.
    const oriana = pair("G6_5");
    expect(oriana[0].areas).toContain("G6_3");
    const s = start().enter("G6_5").enter("G6_6_1").enter("G6_3");
    const e = replay(grant(s));
    for (const b of oriana) expect(e.buffStatus(NAME, b.id), b.id).toBe("collected");
    for (const b of pair("G6_6_2")) expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  it("Oriana's pair that lands late in G6_6_1 or the Act 6 town collects", () => {
    for (const code of ["G6_6_1", "G6_town"]) {
      const e = replay(grant(start().enter("G6_5").enter(code)));
      for (const b of pair("G6_5")) expect(e.buffStatus(NAME, b.id), code).toBe("collected");
    }
  });

  it("the Beast's pair in G_Endgame_Town collects, and only the Beast's", () => {
    const beast = pair("G6_6_2");
    expect(beast[0].landsIn).toEqual(["G_Endgame_Town"]);
    expect(data.areas.G_Endgame_Town).toBeUndefined(); // not a campaign area
    const s = start().enter("G6_6_1").enter("G6_6_2").enter("G_Endgame_Town");
    const e = replay(grant(s));
    for (const b of beast) expect(e.buffStatus(NAME, b.id), b.id).toBe("collected");
    for (const b of pair("G6_5")) expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  it("the same pair in a map or an unlisted town collects nothing", () => {
    const s = start().enter("G6_6_2").enter("Abyss_Hub");
    const e = replay(grant(s));
    for (const b of data.buffs.filter((x) => x.act === ACT6 && x.points))
      expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
  });

  it("the dreams can be entered in any order without moving the marker out of the act", () => {
    const edges = indexQuestData(data).edges;
    const dreams = ["G6_2", "G6_3", "G6_4"];
    for (const order of [dreams, dreams.slice().reverse()]) {
      const s = walkTo6({ skipAreas: dreams });
      for (const code of order) s.enter(code);
      const ch = replay(s).characters().get(NAME)!;
      // The marker follows the player to each dream, forward or back, inside Act 6.
      expect(ch.area).toBe(order[2]);
      expect(edges[ch.routeIndex!].area).toBe(order[2]);
      expect(edges[ch.routeIndex!].act).toBe(ACT6);
    }
  });

  it("Act 6 quests: entering a dream ticks a step and nothing finishes by area alone", () => {
    const e = replay(walkTo6());
    for (const id of [
      "saving-the-sekhema",
      "saving-the-thaumaturge",
      "saving-the-chieftain",
      "the-edge-of-oblivion",
    ]) {
      expect(e.questStatus(NAME, id), id).toBe("in_progress");
    }
  });
});
