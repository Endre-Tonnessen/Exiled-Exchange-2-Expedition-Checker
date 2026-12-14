// Act 3 scenarios on the real data files (quest tracker Phase 4a). Ids come from the
// committed JSON; zones are found by area code and edge position, not by name. Origin:
// written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import {
  EARLY_ACCESS_TEST_VERSION,
  ScenarioLog,
} from "@/web/quest-tracker/dev/scenario";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { buildView } from "@/web/quest-tracker/view/build";
import type { QuestData } from "@/web/quest-tracker/data/types";
import { loadQuestDataFromDisk } from "./support/disk-data";
import { nonTownAreas, walkAct, walkedBuffs } from "./support/walk";

let data: QuestData;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
});

const NAME = "Testa";
const ACT1 = "act1";
const ACT2 = "act2";
const ACT3 = "act3";
// The default version is early access (4.x era); 1.0 cases pass "1.0.0".
const start = (version?: string) =>
  new ScenarioLog().launch(version).levelUp(NAME, "Witch", 1);
const replay = (s: ScenarioLog) => {
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
};
const walk123 = (
  opts: { skipBuffs?: string[]; skipAreas?: string[] } = {},
  version?: string,
) =>
  walkAct(
    walkAct(walkAct(start(version), data, ACT1), data, ACT2),
    data,
    ACT3,
    opts,
  );
const actBuffs = (act: string) => data.buffs.filter((b) => b.act === act);
/** The first area code of the first act after Act 3 (a stub until its own task). */
const nextActCode = () => {
  const next = data.acts[data.acts.findIndex((a) => a.id === ACT3) + 1];
  return Object.entries(data.areas).find(([, a]) => a.act === next.id)![0];
};
/** Number of route edges before `act`'s first edge. */
const edgesBefore = (act: string) => {
  let n = 0;
  for (const r of data.route) {
    if (r.act === act) return n;
    n += r.zones.length;
  }
  throw new Error(`no route for ${act}`);
};
const act3Zones = () => data.route.find((r) => r.act === ACT3)!.zones;
const view = (e: QuestEngine) =>
  buildView(e, indexQuestData(data), {
    selected: null,
    forgotten: [],
    settings: { showOptional: true, showLeague: true, collapseFinished: false },
  });

describe("Act 3 scenarios (real data)", () => {
  it("clean Act 3", () => {
    const e = replay(walk123());
    for (const act of [ACT1, ACT2, ACT3]) {
      for (const b of walkedBuffs(data, act))
        expect(e.buffStatus(NAME, b.id)).toBe("collected");
    }
    // A choice group has one pick: the options not taken are not collected.
    const groups = new Set(
      data.buffs
        .filter((b) => [ACT1, ACT2, ACT3].includes(b.act))
        .map((b) => b.choiceGroup)
        .filter(Boolean),
    );
    for (const g of groups) {
      const options = data.buffs.filter((b) => b.choiceGroup === g);
      expect(
        options.filter((b) => e.buffStatus(NAME, b.id) === "collected"),
      ).toHaveLength(1);
    }
    expect(e.unassigned(NAME)).toEqual([]);
    const v = view(e);
    for (const row of v.buffActs.filter((a) => [ACT1, ACT2, ACT3].includes(a.id))) {
      expect(row.collected).toBe(row.total);
      expect(row.missed).toBe(0);
    }
    expect(v.compact.missed).toEqual([]);
    expect(e.characters().get(NAME)?.routeIndex).toBe(
      edgesBefore(ACT3) + act3Zones().length - 1,
    );
    for (const d of Object.values(e.snapshot().drift)) {
      expect(d.unknownCodes).toEqual({});
      expect(d.unmatchedTexts).toEqual({});
      expect(d.unattributedPoints).toBe(0);
      expect(d.parserFailures).toBe(0);
    }
  });

  // Early-access log: a reward line always came when the buff was taken, so a walked
  // zone with no line is a sure miss (DESIGN_1_0 §5.1, controller's ruling).
  it("missed buff after entering Act 4", () => {
    const missed = data.buffs.find((b) => b.kind === "fire-res" && b.act === ACT3)!;
    const s = walk123({ skipBuffs: [missed.id] });
    s.enter(nextActCode());
    const e = replay(s);
    expect(e.buffStatus(NAME, missed.id)).toBe("missed");
    for (const b of walkedBuffs(data, ACT3).filter((x) => x.id !== missed.id))
      expect(e.buffStatus(NAME, b.id)).toBe("collected");
    // Acts 1 and 2 are untouched by the Act 3 boundary.
    for (const act of [ACT1, ACT2])
      for (const b of walkedBuffs(data, act))
        expect(e.buffStatus(NAME, b.id)).toBe("collected");
    const act3 = view(e).buffActs.find((a) => a.id === ACT3)!;
    expect(act3.missed).toBe(1);
  });

  describe("on a 1.0 log", () => {
    const buff = () => data.buffs.find((b) => b.kind === "fire-res" && b.act === ACT3)!;

    it("a skipped buff in a walked zone is unconfirmed after entering Act 4", () => {
      const s = walk123({ skipBuffs: [buff().id] }, "1.0.0");
      s.enter(nextActCode());
      const e = replay(s);
      expect(e.buffStatus(NAME, buff().id)).toBe("unconfirmed");
      expect(view(e).buffActs.find((a) => a.id === ACT3)!.missed).toBe(0);
    });

    it("its zone never entered, town visited: missed after entering Act 4", () => {
      const b = buff();
      expect(b.areas.some((a) => data.areas[a]?.town)).toBe(true); // lists a town
      const s = walk123({ skipBuffs: [b.id], skipAreas: nonTownAreas(data, b) }, "1.0.0");
      s.enter(nextActCode());
      expect(replay(s).buffStatus(NAME, b.id)).toBe("missed");
    });
  });

  it("a return zone moves the marker forward", () => {
    const zones = act3Zones();
    const first = zones.findIndex((z) => z.area === "G3_3");
    const second = zones.findIndex((z, i) => i > first && z.area === "G3_3");
    expect(first).toBeGreaterThanOrEqual(0);
    expect(second).toBeGreaterThan(first + 1);
    const s = walkAct(walkAct(start(), data, ACT1), data, ACT2);
    // Walk to the edge after the first visit, then on to just before the return edge.
    for (let i = 0; i < second; i++) s.enter(zones[i].area);
    let e = replay(s);
    const base = edgesBefore(ACT3);
    expect(e.characters().get(NAME)?.routeIndex).toBe(base + second - 1);
    s.enter(zones[second].area);
    e = replay(s);
    expect(e.characters().get(NAME)?.routeIndex).toBe(base + second);
  });

  it("an earlier act's town does not drag the marker back", () => {
    const zones = act3Zones();
    const i = zones.findIndex((z) => z.area === "G3_3");
    const s = walkAct(walkAct(start(), data, ACT1), data, ACT2);
    for (let k = 0; k <= i; k++) s.enter(zones[k].area);
    const before = replay(s).characters().get(NAME)!.routeIndex;
    expect(before).toBe(edgesBefore(ACT3) + i);
    s.enter("G2_town").enter(zones[i].area);
    const e = replay(s);
    expect(e.characters().get(NAME)?.routeIndex).toBe(before);
  });

  it("the Servi choice taken, swapped or not, is not missed after Act 3", () => {
    const options = actBuffs(ACT3).filter((b) => b.choiceGroup);
    expect(options.length).toBeGreaterThanOrEqual(2);
    const [a, b] = options;
    const group = a.choiceGroup!;
    const text = (x: typeof a) => x.texts![0].text;

    let s = walk123();
    s.enter(nextActCode());
    let e = replay(s);
    expect(e.choicePick(NAME, group)).toBe(a.id);
    expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
    let row = view(e).buffActs.find((x) => x.id === ACT3)!;
    expect(row.missed).toBe(0);
    expect(row.collected).toBe(row.total);

    // Swap at the vendor (a loss, then the other option): the pick moves.
    s = walk123();
    s.enter(a.areas[0]).lose(NAME, text(a)).receive(NAME, text(b)).enter(nextActCode());
    e = replay(s);
    expect(e.choicePick(NAME, group)).toBe(b.id);
    expect(e.buffStatus(NAME, a.id)).not.toBe("collected");
    row = view(e).buffActs.find((x) => x.id === ACT3)!;
    expect(row.missed).toBe(0);
  });

  it("the same +2 passive points line in two Act 3 areas goes to its own area", () => {
    const pts = actBuffs(ACT3).filter(
      (b) => b.points?.pool === "passive" && b.points.amount === 2,
    );
    expect(pts.length).toBe(2);
    const s = start();
    for (const b of pts.slice().reverse()) s.enter(b.areas[0]).points(2, "Passive");
    const e = replay(s);
    for (const b of pts) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  // 1.0 log (DESIGN_1_0 §5): no reward line for text buffs, so only a points line or a
  // stand-in line proves a buff; every other buff in a walked zone is unconfirmed.
  it("a clean 1.0 walk: points and stand-ins collect, the rest is unconfirmed", () => {
    let s = new ScenarioLog().launch("1.0.0").levelUp(NAME, "Witch", 1);
    for (const act of data.acts.slice(0, 3))
      s = walkAct(s, data, act.id, { era: "1.0" });
    // Entering the next act ends the walk away from every buff zone (a buff is "here"
    // while the character stands in one of its areas).
    s.enter(Object.entries(data.areas).find(([, a]) => a.act === data.acts[3].id)![0]);
    const e = replay(s);
    const actBuffs = data.buffs.filter((b) => b.act === data.acts[2].id);
    const status = (st: string) =>
      actBuffs.filter((b) => e.buffStatus(NAME, b.id) === st).map((b) => b.id);
    expect(status("collected")).toHaveLength(6);
    expect(status("unconfirmed")).toHaveLength(3);
    expect(status("collected").length + status("unconfirmed").length).toBe(actBuffs.length);
    // A points buff is never unconfirmed: its line always comes when it is taken.
    for (const id of status("unconfirmed")) {
      expect(actBuffs.find((b) => b.id === id)!.points).toBeUndefined();
    }
    expect(e.unassigned(NAME)).toEqual([]);
  });

  // Before 1.0 a stand-in line and the reward line both come. Ignagduk's reward was
  // measured from 83 s before her last line to 161 s after it, so both orders occur.
  it("pre-1.0: Ignagduk's line and her reward line, in either order, collect once", () => {
    const b = data.buffs.find((x) => x.id === "spirit-ignagduk")!;
    const si = b.standIns![0];
    const town = b.areas.find((a) => data.areas[a]?.town)!;
    const line = (s: ScenarioLog) => s.npc(si.speaker, si.text + "Bog!");
    const reward = (s: ScenarioLog) => s.receive(NAME, b.texts![0].text);
    const lineFirst = start(EARLY_ACCESS_TEST_VERSION).enter(si.area);
    reward(line(lineFirst).enter(town));
    const rewardFirst = start(EARLY_ACCESS_TEST_VERSION).enter(si.area);
    line(reward(rewardFirst));
    for (const s of [lineFirst, rewardFirst]) {
      const e = replay(s);
      expect(e.buffStatus(NAME, b.id)).toBe("collected");
      expect(e.unassigned(NAME)).toEqual([]);
      expect(e.totals(NAME)[ACT3][b.kind].collected).toBe(b.amount);
    }
  });
});
