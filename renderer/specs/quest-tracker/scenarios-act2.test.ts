// Act 2 scenarios on the real data files (quest tracker Phase 4a). Ids come from the
// committed JSON; nothing here hard-codes a zone. Origin: written for this fork; names
// and lines are invented. Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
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
// The default version is early access (4.x era); 1.0 cases pass "1.0.0".
const start = (version?: string) =>
  new ScenarioLog().launch(version).levelUp(NAME, "Witch", 1);
const replay = (s: ScenarioLog) => {
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
};
const actBuffs = (act: string) => data.buffs.filter((b) => b.act === act);
/** The first area code of the first act after Act 2 (a stub until its own task). */
const nextActCode = () => {
  const next = data.acts[data.acts.findIndex((a) => a.id === ACT2) + 1];
  return Object.entries(data.areas).find(([, a]) => a.act === next.id)![0];
};
const view = (e: QuestEngine) =>
  buildView(e, indexQuestData(data), {
    selected: null,
    forgotten: [],
    settings: { showOptional: true, showLeague: true, collapseFinished: false },
  });

describe("Act 2 scenarios (real data)", () => {
  it("clean Act 2", () => {
    const s = walkAct(walkAct(start(), data, ACT1), data, ACT2);
    const e = replay(s);
    for (const act of [ACT1, ACT2]) {
      for (const b of walkedBuffs(data, act))
        expect(e.buffStatus(NAME, b.id)).toBe("collected");
    }
    // A choice group has one pick: the options not taken are not collected.
    const groups = new Set(
      data.buffs
        .filter((b) => b.act === ACT1 || b.act === ACT2)
        .map((b) => b.choiceGroup)
        .filter(Boolean),
    );
    for (const g of groups) {
      const options = data.buffs.filter((b) => b.choiceGroup === g);
      expect(options.filter((b) => e.buffStatus(NAME, b.id) === "collected")).toHaveLength(
        1,
      );
    }
    expect(e.unassigned(NAME)).toEqual([]);
    const v = view(e);
    for (const row of v.buffActs.filter((a) => a.id === ACT1 || a.id === ACT2)) {
      expect(row.collected).toBe(row.total);
      expect(row.missed).toBe(0);
    }
    expect(v.compact.missed).toEqual([]);
    const lastAct2 = data.route.find((r) => r.act === ACT2)!.zones.length;
    const act1Len = data.route.find((r) => r.act === ACT1)!.zones.length;
    expect(e.characters().get(NAME)?.routeIndex).toBe(act1Len + lastAct2 - 1);
    for (const d of Object.values(e.snapshot().drift)) {
      expect(d.unknownCodes).toEqual({});
      expect(d.unmatchedTexts).toEqual({});
      expect(d.unattributedPoints).toBe(0);
      expect(d.parserFailures).toBe(0);
    }
  });

  // Early-access log: a reward line always came when the buff was taken, so a walked
  // zone with no line is a sure miss (DESIGN_1_0 §5.1, controller's ruling).
  it("missed buff after entering Act 3", () => {
    const missed = data.buffs.find((b) => b.kind === "lightning-res" && b.act === ACT2)!;
    const s = walkAct(walkAct(start(), data, ACT1), data, ACT2, {
      skipBuffs: [missed.id],
    });
    s.enter(nextActCode());
    const e = replay(s);
    expect(e.buffStatus(NAME, missed.id)).toBe("missed");
    for (const b of walkedBuffs(data, ACT2).filter((x) => x.id !== missed.id))
      expect(e.buffStatus(NAME, b.id)).toBe("collected");
    // Act 1 is untouched by the Act 2 boundary.
    for (const b of walkedBuffs(data, ACT1))
      expect(e.buffStatus(NAME, b.id)).toBe("collected");
    const act2 = view(e).buffActs.find((a) => a.id === ACT2)!;
    expect(act2.missed).toBe(1);
  });

  describe("on a 1.0 log", () => {
    const buff = () => data.buffs.find((b) => b.kind === "lightning-res" && b.act === ACT2)!;

    it("a skipped buff in a walked zone is unconfirmed after entering Act 3", () => {
      const s = walkAct(walkAct(start("1.0.0"), data, ACT1), data, ACT2, {
        skipBuffs: [buff().id],
      });
      s.enter(nextActCode());
      const e = replay(s);
      expect(e.buffStatus(NAME, buff().id)).toBe("unconfirmed");
      expect(view(e).buffActs.find((a) => a.id === ACT2)!.missed).toBe(0);
    });

    it("its zones never entered: missed after entering Act 3", () => {
      const b = buff();
      const s = walkAct(walkAct(start("1.0.0"), data, ACT1), data, ACT2, {
        skipBuffs: [b.id],
        skipAreas: nonTownAreas(data, b),
      });
      s.enter(nextActCode());
      expect(replay(s).buffStatus(NAME, b.id)).toBe("missed");
    });
  });

  it("a choice option taken, swapped or not, is not missed after Act 2", () => {
    const options = actBuffs(ACT2).filter((b) => b.choiceGroup);
    expect(options.length).toBeGreaterThanOrEqual(2);
    const [a, b] = options;
    const group = a.choiceGroup!;
    const taken = (x: typeof a) => x.texts![0].text;
    const altar = a.areas[0];

    // Take one option, move on: the group is collected, the other option is not
    // collected, and the act row does not count the group as missed.
    let s = walkAct(walkAct(start(), data, ACT1), data, ACT2);
    s.enter(nextActCode());
    let e = replay(s);
    expect(e.choicePick(NAME, group)).toBe(a.id);
    expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
    let row = view(e).buffActs.find((x) => x.id === ACT2)!;
    expect(row.missed).toBe(0);
    expect(row.collected).toBe(row.total);

    // Swap at the altar (the game logs a loss, then the other option): the pick moves.
    s = start();
    walkAct(walkAct(s, data, ACT1), data, ACT2);
    s.enter(altar).lose(NAME, taken(a)).receive(NAME, taken(b)).enter(nextActCode());
    e = replay(s);
    expect(e.choicePick(NAME, group)).toBe(b.id);
    expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.buffStatus(NAME, a.id)).not.toBe("collected");
    row = view(e).buffActs.find((x) => x.id === ACT2)!;
    expect(row.missed).toBe(0);
  });

  it("the same +2 passive points line in two Act 2 areas goes to its own area", () => {
    const pts = actBuffs(ACT2).filter(
      (b) => b.points?.pool === "passive" && b.points.amount === 2,
    );
    expect(pts.length).toBe(2);
    const s = start();
    for (const b of pts.slice().reverse()) {
      s.enter(b.areas[0]).points(2, "Passive");
    }
    const e = replay(s);
    for (const b of pts) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  it("swapping the altar's option re-grants the fixed Charm Slot: not unassigned", () => {
    // Measured: a swap logs "lost" for the old option and for +1 Charm Slot, then
    // grants the new option and the slot again.
    const slot = data.buffs.find((b) => b.id === "charm-slot-valley")!;
    const [a, b] = data.buffs.filter((x) => x.choiceGroup === "charm-valley");
    const slotText = slot.texts![0].text;
    const text = (x: typeof a) => x.texts![0].text;
    const s = start();
    s.enter(slot.areas[0])
      .receive(NAME, slotText)
      .receive(NAME, text(a))
      .lose(NAME, text(a))
      .lose(NAME, slotText)
      .receive(NAME, text(b))
      .receive(NAME, slotText);
    const e = replay(s);
    expect(e.buffStatus(NAME, slot.id)).toBe("collected");
    expect(e.choicePick(NAME, "charm-valley")).toBe(b.id);
    expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  // 1.0 log (DESIGN_1_0 §5): no reward line for text buffs, so only a points line or a
  // stand-in line proves a buff; every other buff in a walked zone is unconfirmed.
  it("a clean 1.0 walk: points and stand-ins collect, the rest is unconfirmed", () => {
    let s = new ScenarioLog().launch("1.0.0").levelUp(NAME, "Witch", 1);
    for (const act of data.acts.slice(0, 2))
      s = walkAct(s, data, act.id, { era: "1.0" });
    // Entering the next act ends the walk away from every buff zone (a buff is "here"
    // while the character stands in one of its areas).
    s.enter(Object.entries(data.areas).find(([, a]) => a.act === data.acts[2].id)![0]);
    const e = replay(s);
    const actBuffs = data.buffs.filter((b) => b.act === data.acts[1].id);
    const status = (st: string) =>
      actBuffs.filter((b) => e.buffStatus(NAME, b.id) === st).map((b) => b.id);
    expect(status("collected")).toHaveLength(4);
    expect(status("unconfirmed")).toHaveLength(4);
    expect(status("collected").length + status("unconfirmed").length).toBe(actBuffs.length);
    // A points buff is never unconfirmed: its line always comes when it is taken.
    for (const id of status("unconfirmed")) {
      expect(actBuffs.find((b) => b.id === id)!.points).toBeUndefined();
    }
    expect(e.unassigned(NAME)).toEqual([]);
  });
});
