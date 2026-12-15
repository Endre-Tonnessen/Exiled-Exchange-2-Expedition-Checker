// Act 5 scenarios on the real data files (quest tracker 1.0, Task 7). Ids come from the
// committed JSON; buffs are found by kind and area, zones by area code. Origin: written
// for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { buildView } from "@/web/quest-tracker/view/build";
import type { BuffDef, QuestData } from "@/web/quest-tracker/data/types";
import { loadQuestDataFromDisk } from "./support/disk-data";
import { walkAct } from "./support/walk";

let data: QuestData;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
});

const NAME = "Testa";
const ACT5 = "act5";
// A 1.0 log: no reward line exists for a text buff (RESEARCH_1_0 section 1).
const start = () => new ScenarioLog().launch("1.0.0").levelUp(NAME, "Witch", 1);
const replay = (s: ScenarioLog) => {
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
};
const walkTo5 = (opts: { skipAreas?: string[]; skipBuffs?: string[] } = {}) => {
  let s = start();
  for (const act of data.acts.slice(0, 4)) s = walkAct(s, data, act.id, { era: "1.0" });
  return walkAct(s, data, ACT5, { era: "1.0", ...opts });
};
const view = (e: QuestEngine) =>
  buildView(e, indexQuestData(data), {
    selected: null,
    forgotten: [],
    settings: { showOptional: true, showLeague: true, collapseFinished: false },
  });
const act5Buffs = () => data.buffs.filter((b) => b.act === ACT5);
const textBuff = (kind: string): BuffDef =>
  act5Buffs().find((b) => b.kind === kind && b.texts)!;
const pointsAt = (area: string) =>
  act5Buffs().filter((b) => b.points && b.areas[0] === area);

describe("Act 5 scenarios (real data)", () => {
  it("clean Act 5: the four points buffs collect, life and spirit are unconfirmed", () => {
    const e = replay(walkTo5());
    const pts = act5Buffs().filter((b) => b.points);
    expect(pts).toHaveLength(4);
    for (const b of pts) expect(e.buffStatus(NAME, b.id), b.id).toBe("collected");
    // No reward line and no stand-in for either (RESEARCH_1_0 section 6): never "collected".
    expect(act5Buffs().filter((b) => b.texts)).toHaveLength(2);
    for (const b of act5Buffs().filter((x) => x.texts))
      expect(e.buffStatus(NAME, b.id), b.id).toBe("unconfirmed");
    expect(e.unassigned(NAME)).toEqual([]);
    const row = view(e).buffActs.find((a) => a.id === ACT5)!;
    expect(row.missed).toBe(0);
    for (const d of Object.values(e.snapshot().drift)) {
      expect(d.unknownCodes).toEqual({});
      expect(d.unattributedPoints).toBe(0);
      expect(d.parserFailures).toBe(0);
    }
    const zones = data.route.find((r) => r.act === ACT5)!.zones;
    expect(zones.map((z) => z.area)).toContain("G5_6");
    expect(e.characters().get(NAME)?.area).toBe(zones[zones.length - 1].area);
  });

  it("a skipped Blighted Crypt is missed after entering Act 6, the Cisterns stay unconfirmed", () => {
    const spirit = textBuff("spirit");
    const life = textBuff("life");
    const s = walkTo5({ skipAreas: spirit.areas });
    // Before leaving the act the unvisited zone is still ahead, not missed.
    expect(replay(s).buffStatus(NAME, spirit.id)).toBe("ahead");
    s.enter("G6_town");
    const e = replay(s);
    expect(e.buffStatus(NAME, spirit.id)).toBe("missed");
    expect(e.buffStatus(NAME, life.id)).toBe("unconfirmed");
    expect(view(e).buffActs.find((a) => a.id === ACT5)!.missed).toBe(1);
  });

  it("the Cisterns visited with no proof is unconfirmed, here while inside", () => {
    const life = textBuff("life");
    const s = start();
    s.enter(life.areas[0]);
    expect(replay(s).buffStatus(NAME, life.id)).toBe("here");
    s.enter("G5_town");
    expect(replay(s).buffStatus(NAME, life.id)).toBe("unconfirmed");
  });

  it("Thrax's pair counts in the Grand Arena or in town, never as Armando's", () => {
    const [thraxP, thraxW] = pointsAt("G5_6");
    const [armandoP, armandoW] = pointsAt("G5_4");
    expect(thraxP.areas).toContain("G5_town");
    // The pair that ExilePact2's run got after handing in Veronica's book.
    let e = replay(start().enter("G5_town").points(2, "Passive").points(2, "Weapon Set Passive"));
    for (const b of [thraxP, thraxW]) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    for (const b of [armandoP, armandoW])
      expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
    // The pair that landed inside the arena itself.
    e = replay(start().enter("G5_6").points(2, "Passive").points(2, "Weapon Set Passive"));
    for (const b of [thraxP, thraxW]) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    // The pair the owner's log got in the Den of Pleasure.
    e = replay(start().enter("G5_4").points(2, "Passive").points(2, "Weapon Set Passive"));
    for (const b of [armandoP, armandoW]) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    for (const b of [thraxP, thraxW]) expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
  });

  it("after a walk that skipped the arena, Thrax's pair landing in G5_town collects", () => {
    const [thraxP, thraxW] = pointsAt("G5_6");
    const [armandoP, armandoW] = pointsAt("G5_4");
    // Armando's pair also still open (his zone walked, the kill skipped): the town
    // listing, not "the only open pair in the act", has to pick Thrax.
    const s = walkTo5({ skipAreas: ["G5_6"], skipBuffs: [armandoP.id, armandoW.id] });
    s.enter("G5_town").points(2, "Passive").points(2, "Weapon Set Passive");
    const e = replay(s);
    for (const b of [thraxP, thraxW])
      expect(e.buffStatus(NAME, b.id), b.id).toBe("collected");
    for (const b of [armandoP, armandoW])
      expect(e.buffStatus(NAME, b.id), b.id).not.toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
    // Taken on the walk instead, Armando's pair leaves Thrax's the only one open.
    const both = walkTo5({ skipAreas: ["G5_6"] });
    both.enter("G5_town").points(2, "Passive").points(2, "Weapon Set Passive");
    const e2 = replay(both);
    for (const b of [thraxP, thraxW, armandoP, armandoW])
      expect(e2.buffStatus(NAME, b.id), b.id).toBe("collected");
    expect(e2.unassigned(NAME)).toEqual([]);
  });

  it("Thrax's zone never entered, town visited: missed after entering Act 6", () => {
    const [thraxP] = pointsAt("G5_6");
    const s = walkTo5({ skipAreas: ["G5_6"] });
    s.enter("G6_town");
    const e = replay(s);
    expect(e.buffStatus(NAME, thraxP.id)).toBe("missed");
    // Thrax's passive and weapon-set points share a quest and a status: one row, one miss.
    const a5 = view(e).buffActs.find((a) => a.id === ACT5)!;
    expect(a5.missed).toBe(1);
    expect(a5.rows.find((r) => r.status === "missed")!.ids).toHaveLength(2);
  });

  it("Act 5 quests: points close Pleasure and Pain, entering G6_town closes nothing", () => {
    const e = replay(walkTo5());
    const status = (id: string) => e.questStatus(NAME, id);
    expect(status("pleasure-and-pain")).toBe("done");
    // Not a done signal: the area entry would mark skipped quests done (ExilePact2).
    expect(status("the-siege-of-oriath")).not.toBe("done");
    expect(status("the-blighted")).not.toBe("done");
    expect(status("restoring-the-supply")).not.toBe("done");
  });

  it("a passive pair in town does not mark Dear Veronica done; one in the arena does", () => {
    const pair = (code: string) =>
      start().enter(code).points(2, "Passive").points(2, "Weapon Set Passive");
    expect(replay(pair("G5_town")).questStatus(NAME, "dear-veronica")).not.toBe("done");
    expect(replay(pair("G5_6")).questStatus(NAME, "dear-veronica")).toBe("done");
  });

  it("the optional Crypt and Den sit right after the zones they are entered from", () => {
    const areas = data.route.find((r) => r.act === ACT5)!.zones.map((z) => z.area);
    expect(areas.indexOf("G5_8_2")).toBe(areas.indexOf("G5_8_1") + 1);
    expect(areas.indexOf("G5_4")).toBe(areas.indexOf("G5_10") + 1);
  });
});
