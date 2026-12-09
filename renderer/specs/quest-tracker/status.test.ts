// Tests for evidence, overrides and quest status (DESIGN §7; plan Task 4).
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { QuestLogFeed } from "@/web/quest-tracker/log/feed";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { miniData } from "./support/mini-data";

function engineFor(build: (s: ScenarioLog) => void, data = miniData()) {
  const s = new ScenarioLog();
  build(s);
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
}
const base = (s: ScenarioLog) =>
  s.launch().enter("G1_1").levelUp("Testa", "Witch", 1);

describe("quest status rule order", () => {
  it("walks locked, available, in_progress, done", () => {
    const e = new QuestEngine(miniData());
    e.applyLines(new ScenarioLog().launch().lines());
    // No character yet: nothing to read.
    expect(e.questStatus("Testa", "q-auto")).toBe("locked");

    const s = new ScenarioLog();
    s.launch().levelUp("Testa", "Witch", 1);
    e.applyLines(s.lines());
    expect(e.questStatus("Testa", "q-auto")).toBe("locked");

    e.applyLines(new ScenarioLog().enter("G1_1").lines());
    expect(e.questStatus("Testa", "q-auto")).toBe("available");
    e.applyLines(new ScenarioLog().enter("G1_town").lines());
    expect(e.questStatus("Testa", "q-auto")).toBe("in_progress");
    expect(e.firedSteps("Testa", "q-auto")).toEqual(["s1"]);
    e.applyLines(new ScenarioLog().enter("G1_2").lines());
    expect(e.questStatus("Testa", "q-auto")).toBe("done");
  });

  it("overrides: skipped wins, done:false beats the signal, done:true needs no evidence", () => {
    const e = engineFor((s) => base(s).enter("G1_town").enter("G1_2"));
    expect(e.questStatus("Testa", "q-auto")).toBe("done");

    e.setItemOverride("Testa", "quest:q-auto", { skipped: true });
    expect(e.questStatus("Testa", "q-auto")).toBe("skipped");

    e.resetItem("Testa", "quest:q-auto");
    e.setItemOverride("Testa", "quest:q-auto", { done: false });
    expect(e.questStatus("Testa", "q-auto")).toBe("in_progress");

    const f = engineFor((s) => s.launch().levelUp("Testa", "Witch", 1));
    expect(f.questStatus("Testa", "q-auto")).toBe("locked");
    f.setItemOverride("Testa", "quest:q-auto", { done: true });
    expect(f.questStatus("Testa", "q-auto")).toBe("done");
  });

  it("a tick makes a quest in progress and counts as a fired step", () => {
    const e = engineFor((s) => base(s));
    e.setItemOverride("Testa", "quest:q-auto", { ticks: ["s1"] });
    expect(e.questStatus("Testa", "q-auto")).toBe("in_progress");
    expect(e.firedSteps("Testa", "q-auto")).toEqual(["s1"]);
  });

  it("resetItem clears that item's overrides only", () => {
    const e = engineFor((s) => base(s));
    e.setItemOverride("Testa", "quest:q-auto", { skipped: true });
    e.setItemOverride("Testa", "quest:q-reward", { done: true });
    e.resetItem("Testa", "quest:q-auto");
    expect(e.questStatus("Testa", "q-auto")).toBe("available");
    expect(e.questStatus("Testa", "q-reward")).toBe("done");
  });
});

describe("quest signal and cycle guard", () => {
  it("q-partial is locked until q-auto is done, then available", () => {
    const e = engineFor((s) => base(s).enter("G1_town"));
    expect(e.questStatus("Testa", "q-partial")).toBe("locked");
    e.applyLines(new ScenarioLog().enter("G1_2").lines());
    expect(e.questStatus("Testa", "q-partial")).toBe("available");
  });

  it("a cycle of quest signals terminates", () => {
    const data = miniData();
    const auto = data.quests.find((q) => q.id === "q-auto")!;
    auto.unlock = [{ kind: "quest", id: "q-partial", status: "done" }];
    const e = engineFor((s) => base(s), data);
    expect(e.questStatus("Testa", "q-auto")).toBe("locked");
    expect(e.questStatus("Testa", "q-partial")).toBe("locked");
  });
});

describe("signals", () => {
  it("window closing makes a partial quest unknown", () => {
    const e = engineFor((s) => base(s).enter("G1_5"));
    expect(e.questStatus("Testa", "q-partial")).toBe("unknown");
  });

  it("an NPC line in its area is a step", () => {
    const e = engineFor((s) =>
      base(s).enter("G1_town").enter("G1_2").enter("G1_3").npc("Una", "Hello"),
    );
    expect(e.questStatus("Testa", "q-partial")).toBe("in_progress");
  });

  it("an NPC line in another area is not", () => {
    const e = engineFor((s) =>
      base(s).enter("G1_town").enter("G1_2").enter("G1_4").npc("Una", "Hello"),
    );
    expect(e.questStatus("Testa", "q-partial")).toBe("available");
  });

  it("a reward text marks the quest done", () => {
    const e = engineFor((s) => base(s).receive("Testa", "+30 to Spirit"));
    expect(e.questStatus("Testa", "q-reward")).toBe("done");
  });

  it("a level_up signal needs the signal's level and area", () => {
    const data = miniData();
    data.quests.find((q) => q.id === "q-reward")!.done = [
      { kind: "level_up", level: 4, area: "G1_3" },
    ];
    const wrongArea = engineFor(
      (s) => base(s).enter("G1_2").levelUp("Testa", "Witch", 4),
      data,
    );
    expect(wrongArea.questStatus("Testa", "q-reward")).toBe("available");
    const right = engineFor(
      (s) => base(s).enter("G1_3").levelUp("Testa", "Witch", 4),
      data,
    );
    expect(right.questStatus("Testa", "q-reward")).toBe("done");
  });
});

function scenario(): string[] {
  const s = new ScenarioLog();
  s.launch()
    .enter("G1_1")
    .levelUp("Testa", "Witch", 1)
    .enter("G1_town")
    .enter("G1_2")
    .receive("Testa", "+10% to Cold Resistance")
    .enter("G1_3")
    .npc("Una", "Greetings")
    .points(2)
    .receive("Testa", "+30 to Spirit")
    .levelUp("Testa", "Witch", 5)
    .relog()
    .enter("G1_1")
    .levelUp("Brannoch", "Monk", 1)
    .enter("G1_town")
    .enter("G1_2")
    .partyJoin("Mira Vale")
    .levelUp("Mira Vale", "Ranger", 3)
    .receive("Brannoch", "+10% to Cold Resistance")
    .receive("Mira Vale", "+30 to Spirit")
    .enter("G1_3")
    .points(2)
    .noise()
    .relog()
    .enter("G1_4")
    .levelUp("Testa", "Witch", 6)
    .receive("Testa", "+5 to Strength")
    .enter("G1_5")
    .points(2)
    .launch()
    .enter("G1_town")
    .levelUp("Brannoch", "Monk", 7)
    .enter("G1_3")
    .receive("Brannoch", "+30 to Spirit")
    .lose("Brannoch", "+30 to Spirit")
    .enter("G1_4");
  return s.lines();
}

describe("idempotent in any batching", () => {
  const lines = scenario();

  it("scenario is big enough", () => {
    expect(lines.length).toBeGreaterThan(40);
  });

  const all = () => {
    const e = new QuestEngine(miniData());
    e.applyLines(lines);
    return e.snapshot();
  };

  it("one line per call equals all at once", () => {
    const e = new QuestEngine(miniData());
    for (const l of lines) e.applyLines([l]);
    expect(e.snapshot()).toEqual(all());
  });

  it("overlapping live batches through QuestLogFeed equal all at once", () => {
    const e = new QuestEngine(miniData());
    const feed = new QuestLogFeed("me", {
      onReplay: (l) => {
        e.resetEvidence();
        e.applyLines(l);
      },
      onLive: (l) => e.applyLines(l, { live: true }),
      onStatus: () => {},
      requestResync: () => {},
    });
    feed.handle({
      kind: "snapshot",
      clientId: "me",
      generation: 1,
      status: "following",
      lines: lines.slice(0, 10),
    });
    let sent = 0;
    // Batches of 7 whose `from` overlaps the previous batch by 3.
    for (let from = 7, n = 0; from < lines.length; from += 4, n++) {
      const msg = {
        kind: "live" as const,
        generation: 1,
        from,
        lines: lines.slice(from, from + 7),
      };
      feed.handle(msg);
      if (n === 2) feed.handle(msg); // one batch sent twice
    }
    expect(e.snapshot()).toEqual(all());
  });
});

describe("resetEvidence", () => {
  it("keeps overrides across a replay", () => {
    const e = new QuestEngine(miniData());
    e.applyLines(scenario());
    e.setItemOverride("Testa", "quest:q-auto", { ticks: ["s1"] });
    const before = e.snapshot();
    e.resetEvidence();
    expect(e.characters().size).toBe(0);
    e.applyLines(scenario());
    expect(e.overrides().Testa.items["quest:q-auto"]!.ticks).toEqual(["s1"]);
    expect(e.snapshot()).toEqual(before);
  });
});
