// Tests for the widget's header, dropdown, banner and total chips (Phase 3 Task 1).
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import {
  buildHeader,
  characterOptions,
  shownCharacter,
  totalChips,
  versionBanner,
} from "@/web/quest-tracker/view/header";
import type { ViewInput } from "@/web/quest-tracker/view/types";
import { miniData } from "./support/mini-data";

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
  settings: { showOptional: true, showLeague: true, collapseFinished: false },
  ...over,
});
const index = indexQuestData(miniData());

const two = (s: ScenarioLog) =>
  s
    .launch()
    .enter("G1_1")
    .levelUp("Testa", "Witch", 3)
    .newCharacter()
    .enter("G1_1")
    .levelUp("Ölvir", "Warrior", 2);

describe("shownCharacter", () => {
  const e = engineFor(two);
  it("keeps a known visible selection", () => {
    expect(shownCharacter(e, input({ selected: "Testa" }))).toBe("Testa");
  });
  it("falls back to the active name", () => {
    const active = e.active().name;
    expect(active).not.toBeNull();
    expect(shownCharacter(e, input())).toBe(active);
    expect(shownCharacter(e, input({ selected: "Nobody" }))).toBe(active);
    expect(
      shownCharacter(e, input({ selected: "Testa", forgotten: ["Testa"] })),
    ).toBe(active);
  });
  it("falls back for an excluded name", () => {
    const x = engineFor((s) =>
      s
        .launch()
        .enter("G1_1")
        .levelUp("Testa", "Witch", 3)
        .levelUp("Brannoch", "Monk", 4)
        .partyJoin("Brannoch")
        .levelUp("Testa", "Witch", 4),
    );
    expect(x.excludedNames().has("Brannoch")).toBe(true);
    expect(shownCharacter(x, input({ selected: "Brannoch" }))).toBe(
      x.active().name,
    );
  });
  it("is null with no characters", () => {
    expect(shownCharacter(new QuestEngine(miniData()), input())).toBeNull();
  });
});

describe("characterOptions", () => {
  it("leaves out party members and forgotten names, sorted, with flags", () => {
    const e = engineFor((s) =>
      two(s)
        .newCharacter()
        .enter("G1_1")
        .levelUp("Mira Vale", "Ranger", 2)
        .levelUp("Brannoch", "Monk", 4)
        .partyJoin("Brannoch"),
    );
    e.pin("Testa");
    const opts = characterOptions(e, input({ forgotten: ["Ölvir"] }));
    expect(opts.map((o) => o.name)).toEqual(["Mira Vale", "Testa"]);
    expect(opts.find((o) => o.name === "Testa")?.pinned).toBe(true);
    expect(opts.find((o) => o.name === "Mira Vale")?.pinned).toBe(false);
    expect(opts.filter((o) => o.active).map((o) => o.name)).toEqual([
      e.active().name,
    ]);
  });
});

describe("buildHeader", () => {
  it("is empty without a name", () => {
    const h = buildHeader(new QuestEngine(miniData()), index, null);
    expect(h.name).toBeNull();
    expect(h.unsure || h.pinned || h.underLevel).toBe(false);
  });
  it("is unsure while held with no pin, sure when pinned", () => {
    const e = engineFor((s) =>
      s.launch().enter("G1_1").levelUp("Testa", "Witch", 3).relog(),
    );
    expect(buildHeader(e, index, "Testa").unsure).toBe(true);
    e.pin("Testa");
    const h = buildHeader(e, index, "Testa");
    expect(h.unsure).toBe(false);
    expect(h.pinned).toBe(true);
  });
  it("uses display names for act and zone", () => {
    const e = engineFor((s) =>
      s.launch().enter("G1_2").levelUp("Testa", "Witch", 3),
    );
    const h = buildHeader(e, index, "Testa");
    expect(h.act).toBe("Act 1");
    expect(h.zone).toBe("Zone 2");
    expect(h.cls).toBe("Witch");
    expect(h.level).toBe(3);
  });
  it("flags under-level only when both levels are known and level is lower", () => {
    const data = miniData();
    data.areas.G1_2.level = 5;
    const idx = indexQuestData(data);
    const at = (area: string, lvl: number) =>
      buildHeader(
        engineFor(
          (s) => s.launch().enter(area).levelUp("Testa", "Witch", lvl),
          data,
        ),
        idx,
        "Testa",
      );
    expect(at("G1_2", 2).underLevel).toBe(true);
    expect(at("G1_2", 2).zoneLevel).toBe(5);
    expect(at("G1_2", 5).underLevel).toBe(false);
    expect(at("G1_1", 2).underLevel).toBe(false); // zone level unknown
  });
});

describe("versionBanner", () => {
  it("is null without a version line or with an older one", () => {
    expect(versionBanner(engineFor((s) => s.enter("G1_1")))).toBeNull();
    expect(
      versionBanner(engineFor((s) => s.launch("1.0.0").enter("G1_1"))),
    ).toBeNull();
  });
  it("returns both versions when the log is newer", () => {
    expect(
      versionBanner(engineFor((s) => s.launch("99.0.0").enter("G1_1"))),
    ).toEqual({ log: "99.0.0", data: "4.5.3" });
  });
});

describe("totalChips", () => {
  it("drops kinds without a campaign total and matches the engine", () => {
    const e = engineFor((s) =>
      s
        .launch()
        .enter("G1_1")
        .levelUp("Testa", "Witch", 1)
        .enter("G1_2")
        .receive("Testa", "+10% to Cold Resistance"),
    );
    const all = e.totals("Testa").all;
    const chips = totalChips(e, "Testa");
    for (const c of chips) expect(c).toEqual({ kind: c.kind, ...all[c.kind] });
    expect(chips.map((c) => c.kind)).toEqual(
      Object.keys(all).filter((k) => all[k].campaign > 0),
    );
    expect(chips.length).toBeGreaterThan(0);
  });
  it("leaves out a kind that has no campaign total", () => {
    const data = miniData();
    data.acts[0].versions = { until: "1.0.0" }; // a1 no longer applies
    const e = engineFor(
      (s) => s.launch("4.5.3").enter("G1_1").levelUp("Testa", "Witch", 1),
      data,
    );
    const all = e.totals("Testa").all;
    expect(Object.keys(all).length).toBeGreaterThan(
      totalChips(e, "Testa").length,
    );
  });
});
