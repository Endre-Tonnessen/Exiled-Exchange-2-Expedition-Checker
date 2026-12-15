// Act 1 scenarios on the real data files (plan Task 8). Ids come from the committed
// JSON; nothing here hard-codes a buff or zone. Origin: written for this fork; names
// and lines are invented. Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import {
  EARLY_ACCESS_TEST_VERSION,
  ScenarioLog,
} from "@/web/quest-tracker/dev/scenario";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { buildView } from "@/web/quest-tracker/view/build";
import { buffConfirm } from "@/web/quest-tracker/view/rows";
import type { QuestData } from "@/web/quest-tracker/data/types";
import { loadQuestDataFromDisk } from "./support/disk-data";
import { nonTownAreas, receiveBuff, walkAct } from "./support/walk";

let data: QuestData;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
});

const NAME = "Testa";
// The default version is early access (4.x era); 1.0 cases pass "1.0.0".
const start = (version?: string) =>
  new ScenarioLog().launch(version).levelUp(NAME, "Witch", 1);
const replay = (s: ScenarioLog) => {
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
};
const idx = (e: QuestEngine) => e.characters().get(NAME)?.routeIndex;

const act1Buffs = () => data.buffs.filter((b) => b.act === data.route[0].act);
const zones = () => data.route[0].zones;

describe("Act 1 scenarios (real data)", () => {
  it("clean Act 1", () => {
    const s = walkAct(start(), data, data.route[0].act);
    const e = replay(s);
    for (const b of act1Buffs()) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
    // The view agrees: the first act is complete and nothing is missed.
    const v = buildView(e, indexQuestData(data), {
      selected: null,
      forgotten: [],
      settings: { showOptional: true, showLeague: true, collapseFinished: false },
    });
    expect(v.buffActs[0].collected).toBe(v.buffActs[0].total);
    expect(v.buffActs[0].total).toBeGreaterThan(0);
    expect(v.buffActs[0].missed).toBe(0);
    expect(v.compact.missed).toEqual([]);
    expect(idx(e)).toBe(zones().length - 1);
    const firstQuest = data.route[0].zones[0].objectives.flatMap((o) => o.quests ?? [])[0];
    expect(firstQuest).toBeDefined();
    expect(e.questStatus(NAME, firstQuest)).toBe("done");
    for (const d of Object.values(e.snapshot().drift)) {
      expect(d.unknownCodes).toEqual({});
      expect(d.unmatchedTexts).toEqual({});
      expect(d.unattributedPoints).toBe(0);
      expect(d.parserFailures).toBe(0);
    }
  });

  it("identical +2 points in different areas", () => {
    const pts = act1Buffs().filter(
      (b) => b.points?.pool === "passive" && b.points.amount === 2,
    );
    expect(pts.length).toBe(2);
    expect(pts[0].areas[0]).not.toBe(pts[1].areas[0]);
    const s = start();
    for (const b of pts) {
      s.enter(b.areas[0]);
      receiveBuff(s, b);
    }
    const e = replay(s);
    for (const b of pts) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  // Early-access log: a reward line always came when the buff was taken, so a walked
  // zone with no line is a sure miss (DESIGN_1_0 §5.1, controller's ruling).
  it("missed buff after entering Act 2", () => {
    const missed = data.buffs.find((b) => b.kind === "spirit" && b.act === data.acts[0].id)!;
    const area2 = Object.entries(data.areas).find(([, a]) => a.act === data.acts[1].id)![0];
    const s = walkAct(start(), data, data.route[0].act, { skipBuffs: [missed.id] });
    s.enter(area2);
    const e = replay(s);
    expect(e.buffStatus(NAME, missed.id)).toBe("missed");
    for (const b of act1Buffs().filter((x) => x.id !== missed.id)) {
      expect(e.buffStatus(NAME, b.id)).toBe("collected");
    }
  });

  describe("on a 1.0 log", () => {
    const buff = () => data.buffs.find((b) => b.kind === "spirit" && b.act === data.acts[0].id)!;
    const area2 = () => Object.entries(data.areas).find(([, a]) => a.act === data.acts[1].id)![0];

    it("a skipped buff in a walked zone is unconfirmed after entering Act 2", () => {
      const s = walkAct(start("1.0.0"), data, data.route[0].act, { skipBuffs: [buff().id] });
      s.enter(area2());
      expect(replay(s).buffStatus(NAME, buff().id)).toBe("unconfirmed");
    });

    it("its zone never entered, town visited: missed after entering Act 2", () => {
      const b = buff();
      const town = b.areas.find((a) => data.areas[a]?.town)!;
      expect(town).toBeDefined(); // the buff lists a town as a landing zone
      const s = walkAct(start("1.0.0"), data, data.route[0].act, {
        skipBuffs: [b.id],
        skipAreas: nonTownAreas(data, b),
      });
      s.enter(area2());
      const e = replay(s);
      expect(e.characters().get(NAME)!.visited.has(town)).toBe(true);
      expect(e.buffStatus(NAME, b.id)).toBe("missed");
    });
  });

  it("skipped zones move the marker straight ahead", () => {
    const z = zones();
    const e = replay(start().enter(z[0].area).enter(z[3].area));
    expect(idx(e)).toBe(3);
  });

  it("a town revisit does not move the marker back", () => {
    const z = zones();
    const e = replay(
      start().enter(z[0].area).enter(z[1].area).enter(z[2].area).enter(z[1].area),
    );
    expect(idx(e)).toBe(2);
  });

  it("backtracking to an earlier zone moves the marker back to it", () => {
    const z = zones();
    const e = replay(start().enter(z[0].area).enter(z[1].area).enter(z[2].area).enter(z[0].area));
    expect(idx(e)).toBe(0);
  });

  it("an unknown area code leaves the marker alone and counts as drift", () => {
    const z = zones();
    const e = replay(start().enter(z[0].area).enter(z[1].area).enter("G1_999"));
    expect(idx(e)).toBe(1);
    const unknown = Object.values(e.snapshot().drift).reduce(
      (n, d) => n + (d.unknownCodes.G1_999 ?? 0),
      0,
    );
    expect(unknown).toBe(1);
  });

  it("relog mid-zone keeps the marker", () => {
    const z = zones();
    const e = replay(
      start().enter(z[0].area).enter(z[1].area).enter(z[2].area).relog().enter(z[2].area),
    );
    expect(idx(e)).toBe(2);
  });

  // 1.0 log (DESIGN_1_0 §5): no reward line for text buffs, so only a points line or a
  // stand-in line proves a buff; every other buff in a walked zone is unconfirmed.
  it("a clean 1.0 walk: points and stand-ins collect, the rest is unconfirmed", () => {
    let s = new ScenarioLog().launch("1.0.0").levelUp(NAME, "Witch", 1);
    for (const act of data.acts.slice(0, 1))
      s = walkAct(s, data, act.id, { era: "1.0" });
    // Entering the next act ends the walk away from every buff zone (a buff is "here"
    // while the character stands in one of its areas).
    s.enter(Object.entries(data.areas).find(([, a]) => a.act === data.acts[1].id)![0]);
    const e = replay(s);
    const actBuffs = data.buffs.filter((b) => b.act === data.acts[0].id);
    const status = (st: string) =>
      actBuffs.filter((b) => e.buffStatus(NAME, b.id) === st).map((b) => b.id);
    expect(status("collected")).toHaveLength(6);
    expect(status("unconfirmed")).toHaveLength(1);
    expect(status("collected").length + status("unconfirmed").length).toBe(actBuffs.length);
    // A points buff is never unconfirmed: its line always comes when it is taken.
    for (const id of status("unconfirmed")) {
      expect(actBuffs.find((b) => b.id === id)!.points).toBeUndefined();
    }
    expect(e.unassigned(NAME)).toEqual([]);
  });

  // Before 1.0 a stand-in line and the reward line both come. Beira's reward came 9 to
  // 939 s after her line (the item is used later), so only that order is measured.
  describe("pre-1.0: a stand-in line and its own reward line", () => {
    const beira = () => data.buffs.find((b) => b.id === "res-cold-beira")!;
    const lineThenReward = () => {
      const b = beira();
      const si = b.standIns![0];
      return start(EARLY_ACCESS_TEST_VERSION)
        .enter(zones()[0].area)
        .enter(si.area)
        .npc(si.speaker, si.text + "Rot!")
        .enter(zones()[2].area)
        .receive(NAME, b.texts![0].text);
    };

    it("collects the buff once, with no unassigned reward", () => {
      const e = replay(lineThenReward());
      expect(e.buffStatus(NAME, beira().id)).toBe("collected");
      expect(e.unassigned(NAME)).toEqual([]);
      expect(e.snapshot().characters[0].unassigned).toEqual([]);
      const t = e.totals(NAME);
      expect(t[beira().act][beira().kind].collected).toBe(beira().amount);
      // The reward line now holds it: proof from the log itself, not inferred.
      expect(buffConfirm(e, NAME, beira().id)).toBe("log");
    });

    it("gives the same state for a replay split anywhere", () => {
      const lines = lineThenReward().lines();
      const all = replay(lineThenReward());
      for (let cut = 1; cut < lines.length; cut++) {
        const e = new QuestEngine(data);
        e.applyLines(lines.slice(0, cut));
        e.applyLines(lines.slice(cut));
        expect(e.snapshot()).toEqual(all.snapshot());
      }
    });
  });
});
