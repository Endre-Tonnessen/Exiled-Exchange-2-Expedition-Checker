// Dev scenario library and player. Origin: written for this fork; all lines invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { DEV_SCENARIOS } from "@/web/quest-tracker/dev/scenarios";
import { ScenarioPlayer } from "@/web/quest-tracker/dev/player";
import { parseLine } from "@/web/quest-tracker/log/parse-line";
import type { QuestData } from "@/web/quest-tracker/data/types";
import { loadQuestDataFromDisk } from "./support/disk-data";

let data: QuestData;
let speakers: ReadonlySet<string>;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
  speakers = new Set(data.speakers);
});

describe("DEV_SCENARIOS", () => {
  it("has unique ids", () => {
    const ids = DEV_SCENARIOS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(8);
  });

  it("every scenario builds on the real data and yields events", () => {
    for (const sc of DEV_SCENARIOS) {
      const lines = sc.build(data);
      const events = lines.filter((l) => parseLine(l, speakers));
      expect(events.length, sc.id).toBeGreaterThan(0);
    }
  });
});

describe("ScenarioPlayer", () => {
  const lines = () => DEV_SCENARIOS.find((s) => s.id === "party-member")!.build(data);

  it("starts at 0 showing only lines before the first event", () => {
    const l = lines();
    const p = new ScenarioPlayer(l, speakers);
    const first = l.findIndex((x) => parseLine(x, speakers));
    expect(p.pos).toBe(0);
    expect(p.visibleLines()).toEqual(l.slice(0, first));
  });

  it("clamps at both ends and toEnd shows every line", () => {
    const l = lines();
    const p = new ScenarioPlayer(l, speakers);
    p.back();
    expect(p.pos).toBe(0);
    p.toEnd();
    p.step();
    expect(p.pos).toBe(p.total);
    expect(p.visibleLines()).toEqual(l);
    p.reset();
    expect(p.pos).toBe(0);
  });

  it("a step reveals the next event line with the noise before it", () => {
    const l = lines();
    const p = new ScenarioPlayer(l, speakers);
    p.step();
    const first = l.findIndex((x) => parseLine(x, speakers));
    expect(p.visibleLines()).toEqual(l.slice(0, first + 1));
    p.back();
    expect(p.visibleLines()).toEqual(l.slice(0, first));
  });

  it("recentEvents returns the last n, oldest first", () => {
    const p = new ScenarioPlayer(lines(), speakers);
    for (let i = 0; i < 5; i++) p.step();
    const all = lines()
      .map((x) => parseLine(x, speakers))
      .filter((e) => e !== null);
    expect(p.recentEvents(3)).toEqual(all.slice(2, 5));
    p.reset();
    expect(p.recentEvents(3)).toEqual([]);
  });

  it("replaying the visible lines after toEnd matches the whole scenario", () => {
    for (const sc of DEV_SCENARIOS) {
      const l = sc.build(data);
      const p = new ScenarioPlayer(l, speakers);
      p.toEnd();
      const a = new QuestEngine(data);
      a.applyLines(p.visibleLines());
      const b = new QuestEngine(data);
      b.applyLines(l);
      expect(a.snapshot(), sc.id).toEqual(b.snapshot());
    }
  });

  it("mid-scenario, the visible lines are a prefix ending on the k-th event line and replay like it", () => {
    for (const sc of DEV_SCENARIOS) {
      const l = sc.build(data);
      const eventLines = l.filter((x) => parseLine(x, speakers));
      const p = new ScenarioPlayer(l, speakers);
      for (let k = 1; k < p.total; k++) {
        p.step();
        const vis = p.visibleLines();
        expect(vis, sc.id).toEqual(l.slice(0, vis.length));
        expect(vis[vis.length - 1], `${sc.id} k=${k}`).toBe(eventLines[k - 1]);
        const a = new QuestEngine(data);
        a.applyLines(vis);
        const b = new QuestEngine(data);
        b.applyLines(l.slice(0, vis.length));
        expect(a.snapshot(), `${sc.id} k=${k}`).toEqual(b.snapshot());
      }
    }
  });
});
