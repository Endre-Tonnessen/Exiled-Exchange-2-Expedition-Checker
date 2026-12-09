// Tests for the route marker and jump-ahead (DESIGN §7; plan Task 6).
// Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { miniData } from "./support/mini-data";
import type { QuestData } from "@/web/quest-tracker/data/types";

function run(
  build: (s: ScenarioLog) => void,
  opts: { live?: boolean; data?: QuestData } = {},
) {
  const s = new ScenarioLog();
  s.launch().levelUp("Testa", "Witch", 1);
  build(s);
  const e = new QuestEngine(opts.data ?? miniData());
  e.applyLines(s.lines(), { live: opts.live ?? false });
  return e;
}
const idx = (e: QuestEngine) => e.characters().get("Testa")?.routeIndex;

describe("route marker", () => {
  it("forward: G1_1, G1_town, G1_2", () => {
    const e = run((s) => s.enter("G1_1").enter("G1_town").enter("G1_2"));
    expect(idx(e)).toBe(2);
  });

  it("skipped zones: offer lists them; accept ticks, undo restores", () => {
    const e = run((s) => s.enter("G1_1").enter("G1_3"), { live: true });
    expect(idx(e)).toBe(3);
    expect(e.jumpOffer("Testa")).toEqual({
      from: 0,
      to: 3,
      objectives: ["o-G1_town", "o-G1_2"],
    });
    e.setItemOverride("Testa", "route:o-G1_2", { done: false });
    e.acceptJump("Testa");
    expect(e.routeObjectiveDone("Testa", "o-G1_town")).toBe(true);
    expect(e.routeObjectiveDone("Testa", "o-G1_2")).toBe(true);
    e.undoJump("Testa");
    expect(e.routeObjectiveDone("Testa", "o-G1_town")).toBe(false);
    expect(e.routeObjectiveDone("Testa", "o-G1_2")).toBe(false);
    expect(e.overrides()["Testa"].items["route:o-G1_2"]?.done).toBe(false);
    expect(e.overrides()["Testa"].items["route:o-G1_town"]).toBeUndefined();
  });

  it("entering the hideout after accepting a jump keeps undo", () => {
    const e = run((s) => s.enter("G1_1").enter("G1_3"), { live: true });
    e.acceptJump("Testa");
    e.applyLines(new ScenarioLog().enter("Hideout1").lines(), { live: true });
    expect(e.routeObjectiveDone("Testa", "o-G1_2")).toBe(true);
    e.undoJump("Testa");
    expect(e.routeObjectiveDone("Testa", "o-G1_2")).toBe(false);
  });

  it("optional objectives are not offered", () => {
    const e = run((s) => s.enter("G1_1").enter("G1_5"), { live: true });
    expect(e.jumpOffer("Testa")?.objectives).toEqual([
      "o-G1_town",
      "o-G1_2",
      "o-G1_3",
    ]);
  });

  it("the next area event clears the offer", () => {
    const e = run((s) => s.enter("G1_1").enter("G1_3").enter("G1_4"), {
      live: true,
    });
    expect(e.jumpOffer("Testa")).toBeNull();
  });

  it("replay makes no offer", () => {
    const e = run((s) => s.enter("G1_1").enter("G1_3"), { live: false });
    expect(idx(e)).toBe(3);
    expect(e.jumpOffer("Testa")).toBeNull();
  });

  it("town revisit: behind does not move, from G1_1 moves to 1", () => {
    const behind = run((s) => s.enter("G1_1").enter("G1_2").enter("G1_town"));
    expect(idx(behind)).toBe(2);
    const ahead = run((s) => s.enter("G1_1").enter("G1_town"));
    expect(idx(ahead)).toBe(1);
  });

  it("town as next+1 recovery", () => {
    const d = miniData();
    const z = d.route[0].zones;
    d.route[0].zones = [
      z[0],
      z[1],
      z[2],
      { ...z[1], id: "z-G1_town2" },
      z[3],
    ];
    const e = run((s) => s.enter("G1_1").enter("G1_town").enter("G1_town"), {
      data: d,
    });
    // second visit: edge 1 is current, edge 3 is next+1
    expect(idx(e)).toBe(3);
  });

  it("backtracking: at G1_4, entering G1_3 gives 3", () => {
    const e = run((s) => s.enter("G1_4").enter("G1_3"));
    expect(idx(e)).toBe(3);
  });

  it("unknown area code does not move the marker", () => {
    const e = run((s) => s.enter("G1_2").enter("G1_99").enter("Hideout1"));
    expect(idx(e)).toBe(2);
  });
});
