// Act 4 scenarios on the real data files (quest tracker Phase 4a). Ids come from the
// committed JSON; zones are found by area code, not by name. Origin: written for this
// fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { buildView } from "@/web/quest-tracker/view/build";
import type { QuestData } from "@/web/quest-tracker/data/types";
import { loadQuestDataFromDisk } from "./support/disk-data";
import { walkAct, walkedBuffs } from "./support/walk";

let data: QuestData;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
});

const NAME = "Testa";
const ACTS = ["act1", "act2", "act3", "act4"];
const ACT4 = "act4";
const start = () => new ScenarioLog().launch().levelUp(NAME, "Witch", 1);
const replay = (s: ScenarioLog) => {
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
};
const walk1234 = (opts: { skipBuffs?: string[] } = {}) => {
  let s = start();
  for (const act of ACTS) s = walkAct(s, data, act, act === ACT4 ? opts : {});
  return s;
};
const edgesBefore = (act: string) => {
  let n = 0;
  for (const r of data.route) {
    if (r.act === act) return n;
    n += r.zones.length;
  }
  throw new Error(`no route for ${act}`);
};
const view = (e: QuestEngine) =>
  buildView(e, indexQuestData(data), {
    selected: null,
    forgotten: [],
    settings: { collapseFinished: false },
  });

describe("Act 4 scenarios (real data)", () => {
  it("clean Act 4", () => {
    const e = replay(walk1234());
    for (const act of ACTS) {
      for (const b of walkedBuffs(data, act))
        expect(e.buffStatus(NAME, b.id)).toBe("collected");
    }
    // Each choice group has one pick: the options not taken are not collected.
    const groups = new Set(data.buffs.map((b) => b.choiceGroup).filter(Boolean));
    for (const g of groups) {
      const options = data.buffs.filter((b) => b.choiceGroup === g);
      expect(
        options.filter((b) => e.buffStatus(NAME, b.id) === "collected"),
      ).toHaveLength(1);
    }
    expect(e.unassigned(NAME)).toEqual([]);
    const v = view(e);
    for (const row of v.buffActs.filter((a) => ACTS.includes(a.id))) {
      expect(row.collected).toBe(row.total);
      expect(row.missed).toBe(0);
    }
    const zones = data.route.find((r) => r.act === ACT4)!.zones;
    expect(e.characters().get(NAME)?.routeIndex).toBe(
      edgesBefore(ACT4) + zones.length - 1,
    );
    for (const d of Object.values(e.snapshot().drift)) {
      expect(d.unknownCodes).toEqual({});
      expect(d.unmatchedTexts).toEqual({});
      expect(d.unattributedPoints).toBe(0);
      expect(d.parserFailures).toBe(0);
    }
  });

  it("an interlude code after Act 4 counts as drift", () => {
    const s = walk1234();
    const before = replay(s).characters().get(NAME)!.routeIndex;
    s.enter("P1_1");
    const e = replay(s);
    expect(e.characters().get(NAME)?.routeIndex).toBe(before);
    const unknown = Object.values(e.snapshot().drift).flatMap((d) =>
      Object.keys(d.unknownCodes),
    );
    expect(unknown).toContain("P1_1");
  });

  it("a tattoo test pick, swapped or not, is not missed", () => {
    const a = data.buffs.find((b) => b.id === "tawhoa-res")!;
    const b = data.buffs.find((x) => x.id === "tawhoa-attribute")!;
    const group = a.choiceGroup!;
    const row = (e: QuestEngine) => view(e).buffActs.find((x) => x.id === ACT4)!;

    let e = replay(walk1234());
    expect(e.choicePick(NAME, group)).toBe(a.id);
    expect(e.buffStatus(NAME, b.id)).not.toBe("collected");
    expect(row(e).missed).toBe(0);

    // The attribute is taken instead: it matches by text, not by a measured line.
    const s = walk1234({ skipBuffs: [a.id] });
    s.enter(a.areas[0]).receive(NAME, b.texts![0].text);
    e = replay(s);
    expect(e.choicePick(NAME, group)).toBe(b.id);
    expect(e.buffStatus(NAME, a.id)).not.toBe("collected");
    expect(row(e).missed).toBe(0);
  });

  it("the Abandoned Prison flask swap moves the pick", () => {
    const [a, b] = data.buffs.filter((x) => x.choiceGroup === "prison-flask");
    const s = walk1234();
    s.enter(a.areas[0])
      .lose(NAME, a.texts![0].text)
      .receive(NAME, b.texts![0].text);
    const e = replay(s);
    expect(e.choicePick(NAME, "prison-flask")).toBe(b.id);
    expect(e.buffStatus(NAME, a.id)).not.toBe("collected");
  });

  it("the +2 passive points lines of two Act 4 areas go to their own area", () => {
    const pts = data.buffs.filter(
      (b) => b.act === ACT4 && b.points?.pool === "passive",
    );
    expect(pts.length).toBe(2);
    const s = start();
    for (const b of pts.slice().reverse()) s.enter(b.areas[0]).points(2, "Passive");
    const e = replay(s);
    for (const b of pts) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  it("the same reward text in two acts goes to the buff of the current zone", () => {
    // +30 to Spirit is in Act 1 (spirit-mists) and Act 3 (spirit-ignagduk).
    const byText = new Map<string, typeof data.buffs>();
    for (const b of data.buffs)
      for (const t of b.texts ?? [])
        byText.set(t.text, [...(byText.get(t.text) ?? []), b]);
    const repeated = [...byText].filter(
      ([, bs]) => new Set(bs.map((b) => b.act)).size > 1,
    );
    expect(repeated.length).toBeGreaterThan(0);
    for (const [text, bs] of repeated) {
      // Received in the later act first, so the order can not be what decides.
      const s = start();
      for (const b of bs.slice().reverse()) s.enter(b.areas[0]).receive(NAME, text);
      const e = replay(s);
      for (const b of bs) expect(e.buffStatus(NAME, b.id), b.id).toBe("collected");
      expect(e.unassigned(NAME)).toEqual([]);
    }
  });

  // 1.0 log (DESIGN_1_0 §5): no reward line for text buffs, so only a points line or a
  // stand-in line proves a buff; every other buff in a walked zone is unconfirmed.
  it("a clean 1.0 walk: points and stand-ins collect, the rest is unconfirmed", () => {
    let s = new ScenarioLog().launch("1.0.0").levelUp(NAME, "Witch", 1);
    for (const act of data.acts.slice(0, 4))
      s = walkAct(s, data, act.id, { era: "1.0" });
    const e = replay(s);
    const actBuffs = data.buffs.filter((b) => b.act === data.acts[3].id);
    const status = (st: string) =>
      actBuffs.filter((b) => e.buffStatus(NAME, b.id) === st).map((b) => b.id);
    expect(status("collected")).toHaveLength(10);
    expect(status("unconfirmed")).toHaveLength(5);
    expect(status("collected").length + status("unconfirmed").length).toBe(actBuffs.length);
    // A points buff is never unconfirmed: its line always comes when it is taken.
    for (const id of status("unconfirmed")) {
      expect(actBuffs.find((b) => b.id === id)!.points).toBeUndefined();
    }
    expect(e.unassigned(NAME)).toEqual([]);
  });

  // Before 1.0 Hinekora's test-end line and the reward line both come, the reward 5 to
  // 133 s after the line; the reward line names the pick, which wins over the proof.
  it("pre-1.0: Hinekora's line then the reward line names the pick, nothing unassigned", () => {
    const res = data.buffs.find((b) => b.id === "tawhoa-res")!;
    const attr = data.buffs.find((b) => b.id === "tawhoa-attribute")!;
    const group = res.choiceGroup!;
    const si = res.standIns![0];
    for (const [taken, other] of [
      [res, attr],
      [attr, res],
    ]) {
      const e = replay(
        start()
          .enter(si.area)
          .npc(si.speaker, si.text + "…")
          .receive(NAME, taken.texts![0].text)
          .enter("G4_town"),
      );
      expect(e.choicePick(NAME, group)).toBe(taken.id);
      expect(e.buffStatus(NAME, taken.id)).toBe("collected");
      expect(e.buffStatus(NAME, other.id)).not.toBe("collected");
      expect(e.unassigned(NAME)).toEqual([]);
      expect(e.totals(NAME)[ACT4][taken.kind].collected).toBe(taken.amount);
      expect(e.pickUnknown(NAME)[ACT4]).toBe(0);
      const row = view(e)
        .buffActs.find((a) => a.id === ACT4)!
        .rows.find((r) => r.id === taken.id)!;
      expect(row).toMatchObject({ confirm: "log" });
      expect(row.options?.find((o) => o.picked)?.id).toBe(taken.id);
    }
  });
});
