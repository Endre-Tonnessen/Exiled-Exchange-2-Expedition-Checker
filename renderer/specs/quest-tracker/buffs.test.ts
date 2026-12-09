// Tests for buff resolution, unassigned rewards and choices (DESIGN §7; plan Task 5).
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { miniData } from "./support/mini-data";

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
    expect(e.drift()["9.9.9"]?.unattributedPoints ?? 0).toBe(0);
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
