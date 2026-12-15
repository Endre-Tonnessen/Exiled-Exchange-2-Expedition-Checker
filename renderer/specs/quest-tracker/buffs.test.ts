// Tests for buff resolution, unassigned rewards and choices (DESIGN §7; plan Task 5).
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import {
  EARLY_ACCESS_TEST_VERSION,
  ScenarioLog,
} from "@/web/quest-tracker/dev/scenario";
import { miniData, standInData } from "./support/mini-data";

function engineFor(build: (s: ScenarioLog) => void) {
  const s = new ScenarioLog();
  build(s);
  const e = new QuestEngine(miniData());
  e.applyLines(s.lines());
  return { e, lines: s.lines() };
}
const base = (s: ScenarioLog) =>
  s.launch().enter("G1_1").levelUp("Testa", "Witch", 1);

describe("buff resolution", () => {
  it("area match: cold received in G1_2 collects cold", () => {
    const { e } = engineFor((s) =>
      base(s).enter("G1_2").receive("Testa", "+10% to Cold Resistance"),
    );
    expect(e.buffStatus("Testa", "cold")).toBe("collected");
  });

  it("act-unique fallback: cold received in town collects cold", () => {
    const { e } = engineFor((s) =>
      base(s).enter("G1_town").receive("Testa", "+10% to Cold Resistance"),
    );
    expect(e.buffStatus("Testa", "cold")).toBe("collected");
  });

  it("identical points in different areas", () => {
    const { e } = engineFor((s) =>
      base(s).enter("G1_3").points(2).enter("G1_5").points(2),
    );
    expect(e.buffStatus("Testa", "pts-a")).toBe("collected");
    expect(e.buffStatus("Testa", "pts-b")).toBe("collected");
    expect(e.unassigned("Testa")).toEqual([]);
  });

  it("identical points in town go unassigned, and an assignment survives replay", () => {
    const { e, lines } = engineFor((s) => base(s).enter("G1_town").points(2));
    const un = e.unassigned("Testa");
    expect(un).toHaveLength(1);
    expect(un[0].act).toBe("a1");
    expect(un[0].points).toEqual({ pool: "passive", amount: 2 });
    e.assignUnassigned("Testa", un[0].key, "pts-b");
    expect(e.buffStatus("Testa", "pts-b")).toBe("collected");
    expect(e.unassigned("Testa")).toEqual([]);
    e.resetEvidence();
    e.applyLines(lines);
    expect(e.buffStatus("Testa", "pts-b")).toBe("collected");
    expect(e.unassigned("Testa")).toEqual([]);
    e.assignUnassigned("Testa", un[0].key, null);
    expect(e.unassigned("Testa")).toHaveLength(1);
    expect(e.buffStatus("Testa", "pts-b")).not.toBe("collected");
  });

  it("identical events get distinct keys", () => {
    const { e } = engineFor((s) =>
      base(s).enter("G1_town").points(2).points(2),
    );
    const keys = e.unassigned("Testa").map((u) => u.key);
    expect(new Set(keys).size).toBe(2);
  });

  it("reward in hideout uses the last campaign act; points there are ignored", () => {
    const { e } = engineFor((s) =>
      base(s)
        .enter("G1_town")
        .enter("Hideout1")
        .receive("Testa", "+10% to Cold Resistance")
        .points(2),
    );
    expect(e.buffStatus("Testa", "cold")).toBe("collected");
    expect(e.unassigned("Testa")).toEqual([]);
    expect(e.drift()[EARLY_ACCESS_TEST_VERSION]?.unattributedPoints ?? 0).toBe(0);
  });

  it("a saved assignment of an archived record does not count for a reused name", () => {
    const s = new ScenarioLog();
    base(s).enter("G1_town").points(2);
    const first = s.lines().length;
    const e = new QuestEngine(miniData());
    e.applyLines(s.lines());
    const key = e.unassigned("Testa")[0].key;
    e.assignUnassigned("Testa", key, "pts-b");
    expect(e.buffStatus("Testa", "pts-b")).toBe("collected");
    s.relog().newCharacter().levelUp("Testa", "Witch", 2);
    e.applyLines(s.lines().slice(first));
    expect([...e.characters().keys()].sort()).toEqual(["Testa", "Testa (earlier)"]);
    expect(e.buffStatus("Testa", "pts-b")).not.toBe("collected");
    expect(e.unassigned("Testa (earlier)").map((u) => u.key)).toEqual([key]);
  });

  it("a text no buff has is ignored", () => {
    const { e } = engineFor((s) =>
      base(s).enter("G1_2").receive("Testa", "+99 to Nothing"),
    );
    expect(e.unassigned("Testa")).toEqual([]);
    expect(e.characters().get("Testa")!.collected.size).toBe(0);
  });
});

describe("choices", () => {
  it("swapped choice keeps the latest pick", () => {
    const { e } = engineFor((s) =>
      base(s)
        .enter("G1_4")
        .receive("Testa", "+5 to Strength")
        .lose("Testa", "+5 to Strength")
        .receive("Testa", "+5 to Intelligence"),
    );
    expect(e.choicePick("Testa", "ch")).toBe("ch-int");
    expect(e.buffStatus("Testa", "ch-int")).toBe("collected");
    expect(e.buffStatus("Testa", "ch-str")).not.toBe("collected");
    e.applyLines(new ScenarioLog().lose("Testa", "+5 to Strength").lines());
    expect(e.choicePick("Testa", "ch")).toBe("ch-int");
    e.applyLines(new ScenarioLog().lose("Testa", "+5 to Intelligence").lines());
    expect(e.choicePick("Testa", "ch")).toBeNull();
  });
});

describe("lost lines on plain buffs", () => {
  it("a lost line un-collects the buff, so a re-grant attributes to it again", () => {
    const { e } = engineFor((s) =>
      base(s)
        .enter("G1_2")
        .receive("Testa", "+10% to Cold Resistance")
        .lose("Testa", "+10% to Cold Resistance")
        .receive("Testa", "+10% to Cold Resistance"),
    );
    expect(e.buffStatus("Testa", "cold")).toBe("collected");
    expect(e.unassigned("Testa")).toEqual([]);
  });

  it("lost without a re-grant leaves the buff not collected, like a choice option", () => {
    const { e } = engineFor((s) =>
      base(s)
        .enter("G1_2")
        .receive("Testa", "+10% to Cold Resistance")
        .lose("Testa", "+10% to Cold Resistance"),
    );
    expect(e.buffStatus("Testa", "cold")).not.toBe("collected");
  });

  it("a lost line with no collected buff behind it does nothing", () => {
    const { e } = engineFor((s) =>
      base(s)
        .enter("G1_2")
        .lose("Testa", "+10% to Cold Resistance")
        .lose("Testa", "+99 to Nothing"),
    );
    expect(e.characters().get("Testa")!.collected.size).toBe(0);
    expect(e.unassigned("Testa")).toEqual([]);
  });

  it("another character's lost line leaves this one alone", () => {
    const { e } = engineFor((s) =>
      base(s)
        .enter("G1_2")
        .receive("Testa", "+10% to Cold Resistance")
        .levelUp("Brannoch", "Monk", 1)
        .lose("Brannoch", "+10% to Cold Resistance"),
    );
    expect(e.buffStatus("Testa", "cold")).toBe("collected");
  });
});

describe("buff status", () => {
  it("missed after the next act, here when back, collected when taken", () => {
    const { e } = engineFor((s) => base(s).enter("G2_1"));
    expect(e.buffStatus("Testa", "spirit")).toBe("missed");
    e.applyLines(new ScenarioLog().enter("G1_3").lines());
    expect(e.buffStatus("Testa", "spirit")).toBe("here");
    e.applyLines(new ScenarioLog().receive("Testa", "+30 to Spirit").lines());
    expect(e.buffStatus("Testa", "spirit")).toBe("collected");
  });

  it("ahead before reaching it", () => {
    const { e } = engineFor((s) => base(s));
    expect(e.buffStatus("Testa", "spirit")).toBe("ahead");
  });

  it("done:false override un-collects, done:true collects", () => {
    const { e } = engineFor((s) =>
      base(s).enter("G1_2").receive("Testa", "+10% to Cold Resistance"),
    );
    e.setItemOverride("Testa", "buff:cold", { done: false });
    expect(e.buffStatus("Testa", "cold")).not.toBe("collected");
    e.setItemOverride("Testa", "buff:spirit", { done: true });
    expect(e.buffStatus("Testa", "spirit")).toBe("collected");
  });

  it("setItemOverride ignores undefined patch values", () => {
    const { e } = engineFor((s) => base(s));
    e.setItemOverride("Testa", "buff:cold", { done: true });
    e.setItemOverride("Testa", "buff:cold", { done: undefined });
    expect(e.overrides().Testa.items["buff:cold"]!.done).toBe(true);
  });
});

describe("hand assignment", () => {
  it("a replayed assignment is not double-collected by a later identical event", () => {
    const { e, lines } = engineFor((s) => base(s).enter("G1_town").points(2));
    e.assignUnassigned("Testa", e.unassigned("Testa")[0].key, "pts-b");
    const more = new ScenarioLog({ start: "2026/01/03 03:04:05" })
      .enter("G1_5")
      .points(2)
      .lines();
    e.resetEvidence();
    e.applyLines([...lines, ...more]);
    expect(e.buffStatus("Testa", "pts-a")).toBe("collected");
    expect(e.buffStatus("Testa", "pts-b")).toBe("collected");
    expect(e.unassigned("Testa")).toEqual([]);
  });
});

describe("1.0: visited areas, unconfirmed, stand-ins (DESIGN_1_0 §5.1, §5.2)", () => {
  // A 1.0 log: the default ScenarioLog version is early access (4.x era), where a
  // `texts` buff visited with no reward line is missed rather than unconfirmed.
  const base10 = (s: ScenarioLog) =>
    s.launch("1.0.0").enter("G1_1").levelUp("Testa", "Witch", 1);
  const SAGE = "We will meet again, exile.";
  function siEngine(build: (s: ScenarioLog) => void, data = standInData()) {
    const s = new ScenarioLog();
    build(s);
    const e = new QuestEngine(data);
    e.applyLines(s.lines());
    return e;
  }

  it("visited its area, no line, then the next act: unconfirmed", () => {
    const e = siEngine((s) => base10(s).enter("G2_1").enter("G2_town"));
    expect(e.buffStatus("Testa", "si-sage")).toBe("unconfirmed");
    e.applyLines(new ScenarioLog().enter("G3_1").lines());
    expect(e.buffStatus("Testa", "si-sage")).toBe("unconfirmed");
  });

  it("never entered any of its areas, then the next act: missed", () => {
    const e = siEngine((s) => base10(s).enter("G2_town").enter("G3_1"));
    expect(e.buffStatus("Testa", "si-sage")).toBe("missed");
  });

  it("going back to an earlier act keeps it missed (furthest act)", () => {
    const e = siEngine((s) =>
      base10(s).enter("G2_town").enter("G3_1").enter("G2_town").enter("G1_town"),
    );
    expect(e.buffStatus("Testa", "si-sage")).toBe("missed");
    expect(e.buffStatus("Testa", "spirit")).toBe("missed");
    const snap = e.snapshot().characters[0];
    expect(snap.furthestAct).toBe(2);
    expect(snap.visited).toEqual(["G1_1", "G1_town", "G2_town", "G3_1"]);
  });

  it("maps and hideouts are not visited areas and move no act", () => {
    const e = siEngine((s) => base10(s).enter("Hideout1").enter("MapFoo"));
    const snap = e.snapshot().characters[0];
    expect(snap.visited).toEqual(["G1_1"]);
    expect(snap.furthestAct).toBe(0);
  });

  it("a town counts as visited only for a buff with no other area", () => {
    const data = standInData();
    data.buffs.find((b) => b.id === "si-sage")!.areas = ["G2_1", "G2_town"];
    data.buffs.push({
      id: "in-town",
      act: "a2",
      areas: ["G2_town"],
      source: "test",
      kind: "life",
      amount: 5,
      texts: [{ text: "+5 to Life", verified: "source" }],
    });
    const e = siEngine((s) => base10(s).enter("G2_town").enter("G3_1"), data);
    expect(e.buffStatus("Testa", "si-sage")).toBe("missed");
    expect(e.buffStatus("Testa", "in-town")).toBe("unconfirmed");
  });

  it("early-access log: a visited `texts` buff with no line is missed; 1.0: unconfirmed", () => {
    const walk = (s: ScenarioLog) =>
      s.enter("G1_1").levelUp("Testa", "Witch", 1).enter("G2_1").enter("G3_1");
    const ea = siEngine((s) => walk(s.launch("4.5.3")));
    expect(ea.buffStatus("Testa", "si-sage")).toBe("missed");
    expect(ea.snapshot().characters[0].earlyAccess).toBe(true);
    const rel = siEngine((s) => walk(s.launch("1.0.0")));
    expect(rel.buffStatus("Testa", "si-sage")).toBe("unconfirmed");
    expect(rel.snapshot().characters[0].earlyAccess).toBe(false);
    // The latest attributed event decides: an early-access character played on into 1.0.
    const on = siEngine((s) => {
      walk(s.launch("4.5.3"));
      s.launch("1.0.0").enter("G3_1").levelUp("Testa", "Witch", 2);
    });
    expect(on.buffStatus("Testa", "si-sage")).toBe("unconfirmed");
  });

  it("a points buff is never unconfirmed: its line comes or it was not taken", () => {
    const e = siEngine((s) => base10(s).enter("G1_5").enter("G2_1"));
    expect(e.buffStatus("Testa", "pts-b")).toBe("missed");
  });

  it("an option of a group whose pick the log named is not unconfirmed", () => {
    const e = siEngine((s) =>
      base10(s).enter("G1_4").receive("Testa", "+5 to Strength").enter("G2_1"),
    );
    expect(e.buffStatus("Testa", "ch-str")).toBe("collected");
    expect(e.buffStatus("Testa", "ch-int")).toBe("missed");
  });

  it("a stand-in line in its area collects; the same line again changes nothing", () => {
    const e = siEngine((s) => base10(s).enter("G2_1").npc("The Old Sage", SAGE));
    expect(e.buffStatus("Testa", "si-sage")).toBe("collected");
    expect(e.characters().get("Testa")!.collected.has("si-sage")).toBe(true);
    const before = e.snapshot();
    e.applyLines(new ScenarioLog().npc("The Old Sage", SAGE).lines());
    expect(e.snapshot()).toEqual(before);
    // A later visit to its area says it again: still nothing.
    e.applyLines(
      new ScenarioLog().enter("G2_town").enter("G2_1").npc("The Old Sage", SAGE).lines(),
    );
    const after = e.snapshot();
    expect(after.characters[0].collected).toEqual(before.characters[0].collected);
    expect(after.buffs).toEqual(before.buffs);
  });

  it("a stand-in line in another area, or without its prefix, does not collect", () => {
    const other = siEngine((s) => base10(s).enter("G2_town").npc("The Old Sage", SAGE));
    expect(other.buffStatus("Testa", "si-sage")).not.toBe("collected");
    const prefix = siEngine((s) =>
      base10(s).enter("G2_1").npc("The Old Sage", "Something else entirely."),
    );
    expect(prefix.buffStatus("Testa", "si-sage")).not.toBe("collected");
  });

  it("chat that looks like a stand-in never collects", () => {
    const npcLine = (speaker: string, text: string) =>
      new ScenarioLog().npc(speaker, text).lines()[0];
    const global = npcLine("The Old Sage", SAGE).replace(
      "] The Old Sage:",
      "] #The Old Sage:",
    );
    const guildGroup = npcLine("Ancestor", "Hello").replace("] Ancestor:", "] &Ancestor:");
    const e = new QuestEngine(standInData());
    e.applyLines(base10(new ScenarioLog()).enter("G2_1").lines());
    e.applyLines([global]);
    e.applyLines(new ScenarioLog().enter("G2_2").lines());
    e.applyLines([guildGroup]);
    // Local chat has no prefix: a player named exactly like the speaker, saying the
    // stand-in's text in another zone, is gated out by the zone only.
    e.applyLines(new ScenarioLog().enter("G2_town").lines());
    e.applyLines([npcLine("The Old Sage", SAGE)]);
    // Known limit, accepted: same name, same zone and same text can't be told apart.
    expect(e.buffStatus("Testa", "si-sage")).not.toBe("collected");
    expect(e.buffStatus("Testa", "tat-a")).not.toBe("collected");
    expect(e.snapshot().characters.find((c) => c.name === "Testa")!.provenGroups).toEqual([]);
  });

  it("a stand-in for a choice group proves every option; the pick stays unknown", () => {
    const e = siEngine((s) => base10(s).enter("G2_2").npc("Ancestor", "The cycle continues."));
    expect(e.buffStatus("Testa", "tat-a")).toBe("collected");
    expect(e.buffStatus("Testa", "tat-b")).toBe("collected");
    expect(e.choicePick("Testa", "tat")).toBeNull();
    expect(e.snapshot().characters[0].provenGroups).toEqual(["tat"]);
    // The pick, and so the kind, is unknown: no per-kind collected, counted apart.
    const t = e.totals("Testa");
    expect(t.a2.dexterity).toMatchObject({ collected: 0, campaign: 4, unconfirmed: 0 });
    expect(t.all.dexterity.collected).toBe(0);
    expect(e.pickUnknown("Testa")).toMatchObject({ a2: 1, all: 1 });
  });

  it("a proven group whose option is ticked by hand has a known pick", () => {
    const e = siEngine((s) => base10(s).enter("G2_2").npc("Ancestor", "Hi.").enter("G3_1"));
    e.setItemOverride("Testa", "buff:tat-b", { done: true });
    expect(e.buffStatus("Testa", "tat-b")).toBe("collected");
    expect(e.buffStatus("Testa", "tat-a")).not.toBe("collected");
    expect(e.pickUnknown("Testa").all).toBe(0);
    expect(e.totals("Testa").a2.dexterity.collected).toBe(4);
  });

  it("a hand 'not taken' beats unconfirmed: missed once the act is left", () => {
    const e = siEngine((s) => base10(s).enter("G2_1").enter("G2_town").enter("G3_1"));
    expect(e.buffStatus("Testa", "si-sage")).toBe("unconfirmed");
    e.setItemOverride("Testa", "buff:si-sage", { done: false });
    expect(e.buffStatus("Testa", "si-sage")).toBe("missed");
  });

  it("a hand 'not taken' in the buff's own act reads ahead, not unconfirmed", () => {
    const e = siEngine((s) => base10(s).enter("G2_1").enter("G2_town"));
    e.setItemOverride("Testa", "buff:si-sage", { done: false });
    expect(e.buffStatus("Testa", "si-sage")).toBe("ahead");
  });

  it("'not taken' on every option of a stand-in-proven group: none collected", () => {
    const e = siEngine((s) => base10(s).enter("G2_2").npc("Ancestor", "The cycle continues."));
    for (const id of ["tat-a", "tat-b"])
      e.setItemOverride("Testa", `buff:${id}`, { done: false });
    expect(["tat-a", "tat-b"].map((id) => e.buffStatus("Testa", id))).not.toContain(
      "collected",
    );
  });

  it("totals count unconfirmed apart from collected, a group once", () => {
    const e = siEngine((s) => base10(s).enter("G2_1").enter("G2_2").enter("G3_1"));
    const t = e.totals("Testa");
    expect(t.a2.spirit).toMatchObject({ collected: 0, unconfirmed: 20 });
    expect(t.a2.dexterity).toMatchObject({ collected: 0, unconfirmed: 4 });
    expect(t.all.spirit.unconfirmed).toBe(20);
  });

  it("points in a landsIn zone collect that buff; in a map they are ignored", () => {
    const end = siEngine((s) => base10(s).enter("G2_town").enter("G_Endgame_Town").points(1));
    expect(end.buffStatus("Testa", "pts-end")).toBe("collected");
    expect(end.unassigned("Testa")).toEqual([]);
    const map = siEngine((s) => base10(s).enter("G2_town").enter("MapFoo").points(1));
    expect(map.buffStatus("Testa", "pts-end")).not.toBe("collected");
    expect(map.unassigned("Testa")).toEqual([]);
    // A landsIn zone collects only that buff, not another of the same amount.
    const two = siEngine((s) => base10(s).enter("G_Endgame_Town").points(2));
    expect(two.characters().get("Testa")!.collected.size).toBe(0);
  });

  it("a pre-1.0 log continuing into 1.0: the old reward line still collects", () => {
    const data = standInData();
    data.gameVersion = "1.0.0";
    const e = siEngine((s) => {
      s.launch("4.5.3")
        .enter("G1_1")
        .levelUp("Testa", "Witch", 1)
        .enter("G1_2")
        .receive("Testa", "+10% to Cold Resistance");
      s.launch("1.0.0").enter("G1_3").levelUp("Testa", "Witch", 2);
    }, data);
    expect(e.buffStatus("Testa", "cold")).toBe("collected");
    expect(e.versionCheck().newer).toBe(false);
  });

  it("a replay split anywhere gives the same state, stand-ins included", () => {
    const s = new ScenarioLog();
    base10(s)
      .enter("G2_1")
      .npc("The Old Sage", SAGE)
      .enter("G2_2")
      .npc("Ancestor", "Hello.")
      .enter("G3_1")
      .enter("G_Endgame_Town")
      .points(1)
      .enter("G2_town");
    const lines = s.lines();
    const all = new QuestEngine(standInData());
    all.applyLines(lines);
    for (let cut = 1; cut < lines.length; cut++) {
      const e = new QuestEngine(standInData());
      e.applyLines(lines.slice(0, cut));
      e.applyLines(lines.slice(cut));
      expect(e.snapshot()).toEqual(all.snapshot());
    }
  });
});
