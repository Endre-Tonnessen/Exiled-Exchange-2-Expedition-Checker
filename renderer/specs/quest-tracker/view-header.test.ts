// Tests for the widget's header, dropdown, banner and total chips (quest tracker Phase 3).
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import {
  buildHeader,
  characterOptions,
  selectionFor,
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
    .relog() // a boundary, so the next name becomes the active one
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
    expect(active).toBe("Ölvir");
    expect(shownCharacter(e, input())).toBe(active);
    expect(shownCharacter(e, input({ selected: "Nobody" }))).toBe(active);
    // Selected differs from the active name, so this can't pass trivially.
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
    expect(x.active().name).toBe("Testa");
    expect(shownCharacter(x, input({ selected: "Brannoch" }))).toBe("Testa");
  });
  it("never falls back to a hidden active name", () => {
    expect(
      shownCharacter(e, input({ selected: "Testa", forgotten: ["Ölvir"] })),
    ).toBe("Testa");
    expect(shownCharacter(e, input({ forgotten: ["Ölvir"] }))).toBeNull();
    expect(
      shownCharacter(e, input({ selected: "Nobody", forgotten: ["Ölvir"] })),
    ).toBeNull();
    // Active but excluded as a party member: hidden too.
    const x = engineFor((s) =>
      s.launch().enter("G1_1").levelUp("Testa", "Witch", 3).partyJoin("Testa"),
    );
    expect(x.excludedNames().has("Testa")).toBe(true);
    expect(shownCharacter(x, input())).toBeNull();
  });
  it("is null with no characters", () => {
    expect(shownCharacter(new QuestEngine(miniData()), input())).toBeNull();
  });
});

describe("characterOptions", () => {
  it("leaves out party members and forgotten names, sorted, with flags", () => {
    const e = engineFor((s) =>
      two(s)
        .relog()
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

describe("strangers in town (RESEARCH_1_0 §5)", () => {
  it("a lone level-up of another name in town adds no dropdown entry", () => {
    const e = engineFor((s) =>
      s
        .launch()
        .enter("G1_1")
        .levelUp("Testa", "Witch", 3)
        .enter("G1_town")
        .levelUp("Brannoch", "Monk", 40),
    );
    // The engine keeps the record; only the view leaves it out.
    expect(e.characters().has("Brannoch")).toBe(true);
    expect(characterOptions(e, input()).map((o) => o.name)).toEqual(["Testa"]);
    expect(shownCharacter(e, input({ selected: "Brannoch" }))).toBe("Testa");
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
  it("is unsure only for the active character", () => {
    const e = engineFor((s) =>
      s
        .launch()
        .enter("G1_1")
        .levelUp("Testa", "Witch", 3)
        .relog()
        .newCharacter()
        .enter("G1_1")
        .levelUp("Ölvir", "Warrior", 2)
        .relog(),
    );
    expect(e.active()).toMatchObject({ name: "Ölvir", held: true });
    expect(buildHeader(e, index, "Ölvir").unsure).toBe(true);
    expect(buildHeader(e, index, "Testa").unsure).toBe(false);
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
      versionBanner(engineFor((s) => s.launch("4.5.0").enter("G1_1"))),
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

describe("selectionFor", () => {
  const e = engineFor(two);
  it("stores null for the active character so the view follows play again", () => {
    expect(e.active().name).toBe("Ölvir");
    expect(selectionFor(e, "Ölvir")).toBeNull();
  });
  it("stores the name of any other character", () => {
    expect(selectionFor(e, "Testa")).toBe("Testa");
  });
  it("stores the name when nobody is active", () => {
    expect(selectionFor(engineFor(() => {}), "Testa")).toBe("Testa");
  });
});
