// Tests for character attribution: names, party exclusion, archive on reuse (DESIGN §6).
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { miniData } from "./support/mini-data";

function run(build: (s: ScenarioLog) => void, live = true) {
  const s = new ScenarioLog();
  build(s);
  const e = new QuestEngine(miniData());
  e.applyLines(s.lines(), { live });
  return e;
}

describe("character attribution (DESIGN §6)", () => {
  it("first named line names the held character", () => {
    const e = run((s) =>
      s.launch().enter("G1_1").enter("G1_town").levelUp("Testa", "Witch", 2),
    );
    expect(e.active()).toEqual({ name: "Testa", held: false, pinned: null });
    expect(e.characters().get("Testa")!.area).toBe("G1_town");
  });

  it("two characters alternating", () => {
    const e = run((s) =>
      s
        .launch()
        .enter("G1_2")
        .levelUp("Testa", "Witch", 2)
        .relog()
        .enter("G1_3")
        .levelUp("Brannoch", "Monk", 5)
        .relog()
        .enter("G1_4")
        .levelUp("Testa", "Witch", 3),
    );
    expect(e.characters().size).toBe(2);
    expect(e.active().name).toBe("Testa");
    expect(e.characters().get("Testa")!.area).toBe("G1_4");
    expect(e.characters().get("Brannoch")!.area).toBe("G1_3");
  });

  it("party member levelling", () => {
    const e = run((s) =>
      s
        .launch()
        .enter("G1_2")
        .levelUp("Testa", "Witch", 2)
        .partyJoin("Mira Vale")
        .levelUp("Mira Vale", "Ranger", 4),
    );
    expect([...e.characters().keys()]).toEqual(["Testa"]);
    expect(e.active().name).toBe("Testa");
  });

  it("party member named like an NPC", () => {
    const s = new ScenarioLog();
    s.launch().enter("G1_2").partyJoin("Una").levelUp("Una", "Witch", 3);
    s.npc("Una", "Hello");
    const e = new QuestEngine(miniData());
    e.applyLines(s.lines());
    expect(e.characters().size).toBe(0);
    expect(e.active().held).toBe(true);
    expect(e.characters().has("Una")).toBe(false);
    // The npc line still parses as an npc event (a speaker, not a character).
    const seen: string[] = [];
    const orig = e.apply.bind(e);
    e.apply = (ev, o) => {
      seen.push(ev.kind);
      orig(ev, o);
    };
    e.applyLines([s.lines().at(-1)!]);
    expect(seen).toEqual(["npc"]);
  });

  it("active character excluded goes held", () => {
    const e = run((s) =>
      s.launch().enter("G1_2").levelUp("Testa", "Witch", 2).partyJoin("Testa"),
    );
    expect(e.active().held).toBe(true);
  });

  it("relog mid-zone keeps the same record", () => {
    const e = run((s) =>
      s
        .launch()
        .enter("G1_3")
        .levelUp("Testa", "Witch", 2)
        .relog()
        .enter("G1_3")
        .receive("Testa", "+30 to Spirit"),
    );
    expect([...e.characters().keys()]).toEqual(["Testa"]);
    expect(e.active()).toEqual({ name: "Testa", held: false, pinned: null });
  });

  it("relog in the first zone keeps the character", () => {
    const e = run((s) =>
      s
        .launch()
        .newCharacter()
        .levelUp("Testa", "Witch", 2)
        .relog()
        .enter("G1_1")
        .levelUp("Testa", "Witch", 3),
    );
    expect([...e.characters().keys()]).toEqual(["Testa"]);
    expect(e.characters().get("Testa")!.level).toBe(3);
  });

  it("same name reused archives the old record", () => {
    const reuse = (s: ScenarioLog) =>
      s.relog().newCharacter().levelUp("Testa", "Witch", 2);
    const e = run((s) => {
      s.launch().enter("G1_3").levelUp("Testa", "Witch", 8);
      reuse(s);
    });
    expect([...e.characters().keys()].sort()).toEqual(["Testa", "Testa (earlier)"]);
    expect(e.characters().get("Testa (earlier)")!.campaignArea).toBe("G1_3");
    expect(e.characters().get("Testa")!.area).toBe("G1_1");

    const e3 = run((s) => {
      s.launch().enter("G1_3").levelUp("Testa", "Witch", 8);
      reuse(s);
      s.enter("G1_2");
      s.relog().newCharacter().levelUp("Testa", "Witch", 2);
    });
    expect([...e3.characters().keys()].sort()).toEqual([
      "Testa",
      "Testa (earlier 2)",
      "Testa (earlier)",
    ]);
  });

  it("lower level on the first-zone path also archives", () => {
    const e = run((s) =>
      s
        .launch()
        .newCharacter()
        .levelUp("Testa", "Witch", 5)
        .relog()
        .newCharacter()
        .levelUp("Testa", "Witch", 2),
    );
    expect(e.characters().has("Testa (earlier)")).toBe(true);
  });

  it("held events dropped at the next boundary", () => {
    const e = run((s) =>
      s
        .launch()
        .points(1)
        .relog()
        .levelUp("Testa", "Witch", 2),
    );
    expect(e.snapshot().queued).toBe(0);
    expect(e.characters().get("Testa")!.area).toBeNull();
  });

  it("a live pin receives nameless events even while held", () => {
    const s = new ScenarioLog();
    s.launch().enter("G1_1").levelUp("Brannoch", "Monk", 2);
    const e = new QuestEngine(miniData());
    e.applyLines(s.lines(), { live: false });
    e.pin("Brannoch");
    const t = new ScenarioLog();
    t.relog().enter("G1_2");
    e.applyLines(t.lines(), { live: true });
    expect(e.active().held).toBe(true);
    expect(e.characters().get("Brannoch")!.area).toBe("G1_2");
    expect(e.snapshot().queued).toBe(0);
  });

  it("pin is live only", () => {
    const build = (s: ScenarioLog) =>
      s
        .launch()
        .enter("G1_1")
        .levelUp("Brannoch", "Monk", 2)
        .relog()
        .enter("G1_1")
        .levelUp("Testa", "Witch", 2)
        .enter("G1_3");
    const make = (live: boolean) => {
      const s = new ScenarioLog();
      build(s);
      const e = new QuestEngine(miniData());
      e.applyLines(s.lines(), { live: false });
      e.pin("Brannoch");
      const t = new ScenarioLog();
      t.enter("G1_2");
      e.applyLines(t.lines(), { live });
      return e;
    };
    const liveE = make(true);
    expect(liveE.characters().get("Brannoch")!.area).toBe("G1_2");
    expect(liveE.characters().get("Testa")!.area).toBe("G1_3");
    const replayE = make(false);
    expect(replayE.characters().get("Testa")!.area).toBe("G1_2");
    expect(replayE.characters().get("Brannoch")!.area).toBe("G1_1");
  });

  it("received for an excluded name is counted", () => {
    const e = run((s) =>
      s
        .launch()
        .enter("G1_2")
        .levelUp("Testa", "Witch", 2)
        .partyJoin("Mira Vale")
        .receive("Mira Vale", "+30 to Spirit"),
    );
    expect(e.stats().excludedReceived).toBe(1);
    expect(e.characters().size).toBe(1);
  });

  it("a named event for another name does not change the active character", () => {
    const e = run((s) =>
      s
        .launch()
        .enter("G1_2")
        .levelUp("Testa", "Witch", 2)
        .levelUp("Brannoch", "Monk", 4),
    );
    expect(e.active().name).toBe("Testa");
    expect(e.characters().get("Brannoch")!.level).toBe(4);
  });

  it("resetEvidence clears log state but keeps overrides and the pin", () => {
    const e = run((s) => s.launch().enter("G1_2").levelUp("Testa", "Witch", 2));
    e.setOverrides({ Testa: { items: {}, assign: {} } });
    e.pin("Testa");
    e.resetEvidence();
    expect(e.characters().size).toBe(0);
    expect(e.active()).toEqual({ name: null, held: true, pinned: "Testa" });
    expect(Object.keys(e.overrides())).toEqual(["Testa"]);
  });
});
