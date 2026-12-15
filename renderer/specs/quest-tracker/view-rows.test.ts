// Tests for the widget's rows and buildView (quest tracker Phase 3), on the mini data.
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import {
  RELEASE_TEST_VERSION,
  ScenarioLog,
} from "@/web/quest-tracker/dev/scenario";
import { buffConfirm } from "@/web/quest-tracker/view/rows";
import { buildView } from "@/web/quest-tracker/view/build";
import type { ViewInput } from "@/web/quest-tracker/view/types";
import { miniData, standInData } from "./support/mini-data";

function engineFor(build: (s: ScenarioLog) => void, data = miniData()) {
  const s = new ScenarioLog();
  build(s);
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
}
const input = (over: Partial<ViewInput> = {}): ViewInput => ({
  selected: null,
  forgotten: [],
  settings: { collapseFinished: false },
  ...over,
});
const index = indexQuestData(miniData());
const view = (e: QuestEngine, over: Partial<ViewInput> = {}) =>
  buildView(e, index, input(over));

const at = (area: string) => (s: ScenarioLog) =>
  s.launch().enter("G1_1").levelUp("Testa", "Witch", 3).enter(area);

describe("buffConfirm", () => {
  it("is log after a matching receive", () => {
    const e = engineFor((s) =>
      at("G1_2")(s).receive("Testa", "+10% to Cold Resistance"),
    );
    expect(buffConfirm(e, "Testa", "cold")).toBe("log");
  });
  it("is hand after a done override", () => {
    const e = engineFor(at("G1_1"));
    e.setItemOverride("Testa", "buff:cold", { done: true });
    expect(buffConfirm(e, "Testa", "cold")).toBe("hand");
  });
  it("is hand after assignUnassigned", () => {
    const e = engineFor((s) => at("G1_1")(s).points(2));
    const [u] = e.unassigned("Testa");
    e.assignUnassigned("Testa", u.key, "pts-a");
    expect(buffConfirm(e, "Testa", "pts-a")).toBe("hand");
  });
  it("is null when uncollected", () => {
    const e = engineFor(at("G1_2"));
    expect(buffConfirm(e, "Testa", "cold")).toBeNull();
  });
});

describe("buildView", () => {
  it("is empty for an empty engine", () => {
    const v = view(new QuestEngine(miniData()));
    expect(v.character).toBeNull();
    expect(v.header.name).toBeNull();
    expect(v.characters).toEqual([]);
    expect(v.buffActs).toEqual([]);
    expect(v.unassigned).toEqual([]);
  });

  it("is empty when the only character is forgotten", () => {
    const e = engineFor(at("G1_2"));
    const v = view(e, { forgotten: ["Testa"] });
    expect(v.character).toBeNull();
    expect(v.buffActs).toEqual([]);
  });

  it("lists one entry per act with buffs, with counts and goBack", () => {
    const data = miniData();
    data.buffs.push({
      id: "a2-life",
      act: "a2",
      areas: ["G2_1"],
      source: "test",
      kind: "life",
      amount: 5,
      texts: [{ text: "+5 to Life", verified: "measured" }],
    });
    const idx = indexQuestData(data);
    const e = engineFor(
      (s) =>
        at("G1_2")(s)
          .receive("Testa", "+10% to Cold Resistance")
          .enter("G2_1"),
      data,
    );
    const acts = buildView(e, idx, input()).buffActs;
    expect(acts.map((a) => a.id)).toEqual(["a1", "a2"]);
    expect(acts[0].name).toBe("Act 1");
    const a1 = acts[0];
    expect(a1.collected).toBe(1);
    expect(a1.total).toBe(5); // the choice group counts once
    expect(a1.missed).toBe(4);
    expect(a1.finished).toBe(false);
    // The choice group is one row at its first option's place.
    expect(a1.rows.map((r) => r.id)).toEqual(["cold", "spirit", "pts-a", "pts-b", "ch-str"]);
    const cold = a1.rows.find((r) => r.id === "cold")!;
    expect(cold).toMatchObject({
      status: "collected",
      confirm: "log",
      goBack: null,
      text: "+10% to Cold Resistance",
      kind: "cold-res",
      amount: 10,
      where: "Zone 2",
    });
    const spirit = a1.rows.find((r) => r.id === "spirit")!;
    expect(spirit.status).toBe("missed");
    expect(spirit.goBack).toBe("Zone 3");
    const pts = a1.rows.find((r) => r.id === "pts-a")!;
    expect(pts.text).toBeNull();
    expect(a1.rows.find((r) => r.id === "ch-str")!.choice).toBe(true);
    expect(acts[1]).toMatchObject({ collected: 0, total: 1, missed: 0 });
  });

  it("shows unconfirmed apart from collected and missed in the act summary", () => {
    const e = engineFor((s) =>
      s
        .launch("1.0.0")
        .enter("G1_1")
        .levelUp("Testa", "Witch", 3)
        .enter("G1_2")
        .enter("G1_3")
        .enter("G1_4"),
    );
    const a1 = view(e).buffActs[0];
    const cold = a1.rows.find((r) => r.id === "cold")!;
    expect(cold.status).toBe("unconfirmed");
    expect(cold.goBack).toBeNull(); // only missed rows point back
    const statuses = a1.rows.map((r) => r.status);
    expect(a1.unconfirmed).toBe(
      statuses.filter((x) => x === "unconfirmed").length,
    );
    expect(a1.unconfirmed).toBeGreaterThan(0);
    expect(a1.collected).toBe(0);
    expect(a1.missed).toBe(0);
  });

  it("marks an act finished only when everything is collected", () => {
    const e = engineFor(at("G1_1"));
    for (const b of ["cold", "spirit", "pts-a", "pts-b", "ch-str"])
      e.setItemOverride("Testa", `buff:${b}`, { done: true });
    const a = view(e).buffActs[0];
    expect(a.collected).toBe(a.total);
    expect(a.finished).toBe(true);
    expect(a.missed).toBe(0);
  });

  it("shows an unassigned reward with its candidates only", () => {
    const e = engineFor((s) =>
      at("G1_2")(s)
        .receive("Testa", "+10% to Cold Resistance")
        .receive("Testa", "+10% to Cold Resistance") // nothing left: no candidate
        .enter("G1_1")
        .points(2),
    );
    expect(e.unassigned("Testa").length).toBe(2);
    const u = view(e).unassigned;
    expect(u).toHaveLength(1);
    expect(u[0].points).toEqual({ pool: "passive", amount: 2 });
    expect(u[0].text).toBeNull();
    expect(u[0].act).toBe("a1");
    expect(u[0].candidates.map((c) => c.id)).toEqual(["pts-a", "pts-b"]);
  });

  it("shows a selected non-active character", () => {
    const e = engineFor((s) =>
      s
        .launch()
        .enter("G1_1")
        .levelUp("Testa", "Witch", 3)
        .relog()
        .newCharacter()
        .enter("G1_1")
        .levelUp("Ölvir", "Warrior", 2),
    );
    expect(view(e).character).toBe("Ölvir");
    const v = view(e, { selected: "Testa" });
    expect(v.character).toBe("Testa");
    expect(v.header.name).toBe("Testa");
    expect(v.header.unsure).toBe(false);
  });
});

// DESIGN_UI §5.2-5.3: the one screen's rows and status block.
describe("one-screen rows and status", () => {
  // Own area and source, so no other mini-data buff can take their points lines.
  const pairData = () => {
    const d = miniData();
    const pair = (id: string, pool: "passive" | "weapon-set") => ({
      id,
      act: "a1",
      areas: ["G1_1"],
      source: "pair-boss",
      kind: pool,
      amount: 2,
      points: { pool, amount: 2 },
    });
    d.buffs.push(pair("pair-p", "passive"), pair("pair-w", "weapon-set"));
    return d;
  };
  const a1Rows = (e: QuestEngine, d = miniData()) =>
    buildView(e, indexQuestData(d), input()).buffActs.find((a) => a.id === "a1")!.rows;

  it("a choice group is one row with every option", () => {
    const rows = a1Rows(engineFor(at("G1_1")));
    const ch = rows.filter((r) => r.ids.includes("ch-str") || r.ids.includes("ch-int"));
    expect(ch).toHaveLength(1);
    expect(ch[0].ids).toEqual(["ch-str", "ch-int"]);
    expect(ch[0].options?.length).toBe(2);
    expect(ch[0].options?.every((o) => !o.picked)).toBe(true);
  });

  it("a choice row names the picked option", () => {
    const e = engineFor((s) => at("G1_4")(s).receive("Testa", "+5 to Intelligence"));
    const ch = a1Rows(e).find((r) => r.choice)!;
    expect(ch.status).toBe("collected");
    expect(ch.text).toBe("+5 to Intelligence");
    expect(ch.options?.map((o) => [o.id, o.picked])).toEqual([
      ["ch-str", false],
      ["ch-int", true],
    ]);
  });

  it("a points pair with equal status merges", () => {
    const d = pairData();
    const e = engineFor(
      (s) => at("G1_3")(s).enter("G1_1").points(2).points(2, "Weapon Set Passive"),
      d,
    );
    const pair = a1Rows(e, d).filter((r) => r.ids.some((id) => id.startsWith("pair-")));
    expect(pair).toHaveLength(1);
    expect(pair[0].ids).toEqual(["pair-p", "pair-w"]);
    expect(pair[0].also).toHaveLength(1);
    expect(pair[0].status).toBe("collected");
  });

  it("a pair with different status stays two rows", () => {
    const d = pairData();
    const e = engineFor((s) => at("G1_3")(s).enter("G1_1").points(2), d);
    const pair = a1Rows(e, d).filter((r) => r.ids.some((id) => id.startsWith("pair-")));
    expect(pair.map((r) => [r.ids, r.status])).toEqual([
      [["pair-p"], "collected"],
      [["pair-w"], "here"],
    ]);
  });

  it("status: missed box lists a flipped assumed buff", () => {
    const d = standInData();
    const e = engineFor(
      (s) =>
        s
          .launch(RELEASE_TEST_VERSION)
          .enter("G1_1")
          .levelUp("Testa", "Witch", 1)
          .enter("G2_1")
          .enter("G2_town")
          .enter("G3_1"),
      d,
    );
    e.setItemOverride("Testa", "buff:si-sage", { done: false });
    const v = buildView(e, indexQuestData(d), input());
    expect(v.status.missed.map((r) => r.id)).toContain("si-sage");
    const a2 = v.buffActs.find((a) => a.id === "a2")!;
    expect(a2.missed).toBeGreaterThan(0);
  });

  it("status: next is the here row, then ahead rows in route order", () => {
    const s = view(engineFor(at("G1_3"))).status;
    expect(s.next?.ids).toContain("spirit");
    expect(s.next?.status).toBe("here");
    // Ahead rows from here on, in route order (G1_4, G1_5); cold (G1_2) lies behind.
    expect(s.after.map((r) => r.ids[0])).toEqual(["ch-str", "pts-b"]);
    expect(s.moreInAct).toBe(0);
    expect(s.campaignDone).toBe(false);
  });

  it("status: moreInAct counts the ahead rows past the two shown", () => {
    const s = view(engineFor((s) => s.launch().enter("Hideout1").levelUp("Testa", "Witch", 3)))
      .status;
    // cold (G1_2), then spirit and pts-a (G1_3), ch (G1_4), pts-b (G1_5).
    expect(s.next?.ids).toEqual(["cold"]);
    expect(s.after.map((r) => r.ids[0])).toEqual(["spirit", "pts-a"]);
    expect(s.moreInAct).toBe(2);
  });

  it("status: a choice group taken is not missed; untaken it is one miss", () => {
    const taken = view(
      engineFor((s) => at("G1_4")(s).receive("Testa", "+5 to Strength").enter("G2_1")),
    ).status.missed.flatMap((r) => r.ids);
    expect(taken).not.toContain("ch-str");
    expect(taken).not.toContain("ch-int");
    const untaken = view(engineFor(at("G2_1"))).status.missed.filter((r) => r.choice);
    expect(untaken.map((r) => r.ids)).toEqual([["ch-str", "ch-int"]]);
  });

  it("status: no character renders empty", () => {
    expect(view(new QuestEngine(miniData())).status).toEqual({
      missed: [],
      next: null,
      after: [],
      moreInAct: 0,
      campaignDone: false,
    });
  });

  it("status: past every buff, the campaign is done", () => {
    const e = engineFor(at("G2_1"));
    for (const b of ["cold", "spirit", "pts-a", "pts-b", "ch-str"])
      e.setItemOverride("Testa", `buff:${b}`, { done: true });
    const s = view(e).status;
    expect(s.next).toBeNull();
    expect(s.missed).toEqual([]);
    // a2 has no buffs in miniData, so nothing is left.
    expect(s.campaignDone).toBe(true);
  });

  it("act done counts unconfirmed as done", () => {
    const d = standInData();
    const e = engineFor(
      (s) =>
        s
          .launch(RELEASE_TEST_VERSION)
          .enter("G1_1")
          .levelUp("Testa", "Witch", 1)
          .enter("G2_1")
          .enter("G3_1"),
      d,
    );
    expect(e.buffStatus("Testa", "si-sage")).toBe("unconfirmed");
    const a2 = buildView(e, indexQuestData(d), input()).buffActs.find((a) => a.id === "a2")!;
    const sage = a2.rows.find((r) => r.id === "si-sage")!;
    expect(sage.act).toBe("Act 2");
    expect(a2.done).toBe(
      a2.rows.filter((r) => r.status === "collected" || r.status === "unconfirmed").length,
    );
    expect(a2.done).toBeGreaterThan(0);
  });
});

// DESIGN_1_0 §5.1-5.2: a stand-in proves a choice group but not its pick.
describe("a group proven by a stand-in, pick unknown", () => {
  const siData = () => {
    const d = standInData();
    d.route.push({
      act: "a2",
      zones: [
        {
          id: "z-G2_2",
          area: "G2_2",
          objectives: [{ id: "o-tat", text: "Pass the test", buffs: ["tat-a", "tat-b"] }],
        },
      ],
    });
    return d;
  };
  const proven = (s: ScenarioLog) =>
    s
      .launch(RELEASE_TEST_VERSION)
      .enter("G1_1")
      .levelUp("Testa", "Witch", 1)
      .enter("G2_2")
      .npc("Ancestor", "The cycle continues.")
      .enter("G3_1");

  it("is one row naming every option, collected, inferred, pick unknown", () => {
    const d = siData();
    const e = engineFor(proven, d);
    const v = buildView(e, indexQuestData(d), input());
    const a2 = v.buffActs.find((a) => a.id === "a2")!;
    const tat = a2.rows.filter((r) => r.id === "tat-a" || r.id === "tat-b");
    expect(tat).toHaveLength(1);
    expect(tat[0]).toMatchObject({
      status: "collected",
      confirm: "inferred",
      options: [
        { id: "tat-a", picked: false, text: "+4 to Dexterity", kind: "dexterity", amount: 4 },
        { id: "tat-b", picked: false, text: "+4% to Dexterity", kind: "dexterity", amount: 4 },
      ],
    });
    // The group counts once in the act summary, as collected.
    expect(a2.collected).toBe(1);
  });

  it("names the pick once a reward line names it", () => {
    const d = siData();
    const e = engineFor(
      (s) => proven(s).enter("G2_2").receive("Testa", "+4% to Dexterity"),
      d,
    );
    const rows = buildView(e, indexQuestData(d), input())
      .buffActs.find((a) => a.id === "a2")!
      .rows.filter((r) => r.choice);
    expect(rows.map((r) => [r.id, r.status])).toEqual([["tat-b", "collected"]]);
    expect(rows[0].options?.map((o) => o.picked)).toEqual([false, true]);
  });

  it("marks a plain buff collected by its stand-in as inferred", () => {
    const d = siData();
    const e = engineFor(
      (s) =>
        s
          .launch(RELEASE_TEST_VERSION)
          .enter("G1_1")
          .levelUp("Testa", "Witch", 1)
          .enter("G2_1")
          .npc("The Old Sage", "We will meet again, exile."),
      d,
    );
    expect(buffConfirm(e, "Testa", "si-sage")).toBe("inferred");
  });
});
