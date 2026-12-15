// Tests for QuestTrackerSession (feed + engine + saved overrides + undo).
// Origin: written for this fork (quest tracker Phase 3); names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it, vi } from "vitest";
import type { QuestLogMessage } from "@ipc/quest-log";
import { createSession, QuestTrackerSession } from "@/web/quest-tracker/session";
import { fillDefaults, type QuestTrackerWidget } from "@/web/quest-tracker/widget";
import type { CharacterOverrides } from "@/web/quest-tracker/engine/state";
import type { QuestDataFile } from "@/web/quest-tracker/data/types";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { miniData } from "./support/mini-data";

type Ov = Record<string, CharacterOverrides>;

function setup(overrides: Ov = {}) {
  const requestResync = vi.fn();
  const onChange = vi.fn();
  const save = vi.fn();
  const session = new QuestTrackerSession(
    { data: miniData(), overrides, requestResync, save, onChange },
    "me",
  );
  const snapshot = (lines: string[], generation = 1): QuestLogMessage => ({
    kind: "snapshot",
    clientId: "me",
    generation,
    status: "following",
    lines,
  });
  return { session, requestResync, onChange, save, snapshot };
}
const base = (s: ScenarioLog) => s.launch().enter("G1_1").levelUp("Testa", "Witch", 1);
const townPoints = () => base(new ScenarioLog()).enter("G1_town").points(2).lines();

describe("QuestTrackerSession", () => {
  it("requests no resync before start, exactly one on start", () => {
    const t = setup();
    expect(t.requestResync).not.toHaveBeenCalled();
    t.session.start();
    expect(t.requestResync).toHaveBeenCalledTimes(1);
  });

  it("applies saved overrides before the first replay, and clones them", () => {
    const lines = townPoints();
    const probe = setup();
    probe.session.handle(probe.snapshot(lines));
    const key = probe.session.engine.unassigned("Testa")[0].key;

    const saved: Ov = { Testa: { items: {}, assign: { [key]: "pts-b" } } };
    const t = setup(saved);
    t.session.handle(t.snapshot(lines));
    expect(t.session.engine.buffStatus("Testa", "pts-b")).toBe("collected");
    saved.Testa.assign = {};
    expect(t.session.engine.overrides().Testa.assign[key]).toBe("pts-b");
  });

  it("drops a live message before any snapshot, and the snapshot holds it", () => {
    const t = setup();
    const lines = townPoints();
    t.session.handle({ kind: "live", generation: 1, from: 0, lines });
    expect(t.onChange).not.toHaveBeenCalled();
    t.session.handle(t.snapshot(lines));
    expect(t.session.engine.characters().has("Testa")).toBe(true);
  });

  it("tickObjective twice returns to not done; each save is a clone", () => {
    const t = setup();
    t.session.handle(t.snapshot(base(new ScenarioLog()).lines()));
    t.save.mockClear();
    t.session.tickObjective("Testa", "o-G1_1");
    expect(t.session.engine.routeObjectiveDone("Testa", "o-G1_1")).toBe(true);
    t.session.tickObjective("Testa", "o-G1_1");
    expect(t.session.engine.routeObjectiveDone("Testa", "o-G1_1")).toBe(false);
    expect(t.save).toHaveBeenCalledTimes(2);
    for (const [arg] of t.save.mock.calls)
      expect(arg.overrides).not.toBe(t.session.engine.overrides());
    expect(t.save.mock.calls[0][0].overrides.Testa.items["route:o-G1_1"].done).toBe(true);
  });

  it("toggleQuestDone flips done between true and null", () => {
    const t = setup();
    t.session.handle(t.snapshot(base(new ScenarioLog()).lines()));
    t.session.toggleQuestDone("Testa", "q-auto");
    expect(t.session.engine.overrides().Testa.items["quest:q-auto"]?.done).toBe(true);
    t.session.toggleQuestDone("Testa", "q-auto");
    expect(t.session.engine.overrides().Testa.items["quest:q-auto"]?.done).toBeNull();
  });

  it("setBuffDone sets every given buff as one undo entry", () => {
    const t = setup();
    t.session.handle(t.snapshot(townPoints()));
    t.save.mockClear();
    t.session.setBuffDone("Testa", { cold: true, spirit: false });
    expect(t.session.engine.buffStatus("Testa", "cold")).toBe("collected");
    expect(t.session.engine.overrides().Testa.items["buff:spirit"]?.done).toBe(false);
    expect(t.save).toHaveBeenCalledTimes(1);
    expect(t.session.undoTop()).toEqual({ kind: "buff", id: "cold", done: true });
    t.session.undo();
    expect(t.session.engine.overrides().Testa?.items["buff:cold"]).toBeUndefined();
    expect(t.session.undoTop()).toBeNull();
  });

  it("undo restores the overrides and requests a resync; empty stack is false", () => {
    const t = setup();
    const lines = townPoints();
    t.session.handle(t.snapshot(lines));
    expect(t.session.undo()).toBe(false);
    const key = t.session.engine.unassigned("Testa")[0].key;
    t.session.assign("Testa", key, "pts-b");
    expect(t.session.engine.overrides().Testa.assign[key]).toBe("pts-b");
    t.requestResync.mockClear();
    t.onChange.mockClear();
    expect(t.session.undo()).toBe(true);
    expect(t.session.engine.overrides().Testa?.assign ?? {}).toEqual({});
    expect(t.requestResync).toHaveBeenCalledTimes(1);
    // The view must not stay stale if main never answers the resync (status off).
    expect(t.onChange).toHaveBeenCalledTimes(1);
    expect(t.session.undo()).toBe(false);
  });

  it("acceptJump pushes one undo entry; undo restores the pre-jump overrides and resyncs", () => {
    const t = setup();
    const head = base(new ScenarioLog()).lines();
    t.session.handle(t.snapshot(head));
    const live = new ScenarioLog().enter("G1_3").lines();
    t.session.handle({
      kind: "live",
      generation: 1,
      from: head.length,
      lines: live,
    });
    const before = JSON.stringify(t.session.engine.overrides());
    expect(t.session.engine.jumpOffer("Testa")).not.toBeNull();
    t.session.acceptJump("Testa");
    expect(t.session.engine.jumpOffer("Testa")).toBeNull();
    expect(JSON.stringify(t.session.engine.overrides())).not.toBe(before);
    t.requestResync.mockClear();
    expect(t.session.undo()).toBe(true);
    expect(JSON.stringify(t.session.engine.overrides())).toBe(before);
    expect(t.requestResync).toHaveBeenCalledTimes(1);
    expect(t.session.undo()).toBe(false); // exactly one entry was pushed
  });

  it("undoTop describes the newest hand action and pops with undo", () => {
    const t = setup();
    t.session.handle(t.snapshot(townPoints()));
    expect(t.session.undoTop()).toBeNull();
    t.session.tickObjective("Testa", "o-G1_1");
    expect(t.session.undoTop()).toEqual({ kind: "tick", id: "o-G1_1", done: true });
    t.session.toggleQuestDone("Testa", "q-auto");
    expect(t.session.undoTop()).toEqual({ kind: "quest", id: "q-auto", done: true });
    t.session.toggleQuestDone("Testa", "q-auto");
    expect(t.session.undoTop()).toEqual({ kind: "quest", id: "q-auto", done: false });
    const u = t.session.engine.unassigned("Testa")[0];
    t.session.assign("Testa", u.key, "pts-b");
    expect(t.session.undoTop()).toMatchObject({ kind: "assign", buffId: "pts-b" });
    expect(t.session.undo()).toBe(true);
    expect(t.session.undoTop()).toEqual({ kind: "quest", id: "q-auto", done: false });
    while (t.session.undo());
    expect(t.session.undoTop()).toBeNull();
  });

  it("undoTop names a jump with its step count", () => {
    const t = setup();
    const head = base(new ScenarioLog()).lines();
    t.session.handle(t.snapshot(head));
    t.session.handle({
      kind: "live",
      generation: 1,
      from: head.length,
      lines: new ScenarioLog().enter("G1_3").lines(),
    });
    const n = t.session.engine.jumpOffer("Testa")!.objectives.length;
    t.session.acceptJump("Testa");
    expect(t.session.undoTop()).toEqual({ kind: "jump", count: n });
  });

  it("an outside edit of the overrides empties the undo stack", () => {
    const t = setup();
    t.session.handle(t.snapshot(base(new ScenarioLog()).lines()));
    t.session.tickObjective("Testa", "o-G1_1");
    t.session.externalOverrides({ Testa: { items: {}, assign: {} } });
    expect(t.session.undoTop()).toBeNull();
  });

  it("keeps at most 20 undo steps", () => {
    const t = setup();
    t.session.handle(t.snapshot(base(new ScenarioLog()).lines()));
    for (let i = 0; i < 25; i++) t.session.tickObjective("Testa", `o-${i}`);
    let n = 0;
    while (t.session.undo()) n++;
    expect(n).toBe(20);
  });

  it("ignores its own last save, reloads a different one and resyncs", () => {
    const t = setup();
    const lines = townPoints();
    t.session.handle(t.snapshot(lines));
    const key = t.session.engine.unassigned("Testa")[0].key;
    t.session.assign("Testa", key, "pts-a");
    const own = t.save.mock.calls.at(-1)![0].overrides;
    t.requestResync.mockClear();
    t.onChange.mockClear();
    t.session.externalOverrides(own);
    expect(t.requestResync).not.toHaveBeenCalled();
    expect(t.onChange).not.toHaveBeenCalled();

    const other: Ov = { Testa: { items: {}, assign: { [key]: "pts-b" } } };
    t.session.externalOverrides(other);
    expect(t.requestResync).toHaveBeenCalledTimes(1);
    expect(t.onChange).toHaveBeenCalledTimes(1);
    expect(t.session.undo()).toBe(false); // stack cleared
    t.session.handle(t.snapshot(lines, 2));
    expect(t.session.engine.buffStatus("Testa", "pts-b")).toBe("collected");
    expect(t.session.engine.buffStatus("Testa", "pts-a")).not.toBe("collected");
  });

  it("replay saves known as character names minus excluded ones", () => {
    const t = setup();
    const lines = base(new ScenarioLog()).partyJoin("Brannoch").lines();
    t.session.handle(t.snapshot(lines));
    const known = t.save.mock.calls.at(-1)![0].known as string[];
    const excluded = t.session.engine.excludedNames();
    expect(known).toContain("Testa");
    for (const n of known) expect(excluded.has(n)).toBe(false);
    expect(known).toEqual(
      [...t.session.engine.characters().keys()].filter((n) => !excluded.has(n)),
    );
  });
});

describe("strangers in town (RESEARCH_1_0 §5)", () => {
  it("a record with no area event of its own is not saved as known", () => {
    const t = setup();
    const lines = base(new ScenarioLog())
      .enter("G1_town")
      .levelUp("Brannoch", "Monk", 40)
      .lines();
    t.session.handle(t.snapshot(lines));
    expect(t.session.engine.characters().has("Brannoch")).toBe(true);
    expect(t.save.mock.calls.at(-1)![0].known).toEqual(["Testa"]);
  });
});

describe("createSession", () => {
  const deps = () => ({
    overrides: {},
    requestResync: vi.fn(),
    save: vi.fn(),
    onChange: vi.fn(),
  });

  it("builds a session from fetched files", async () => {
    const d = miniData();
    const fetchJson = async (f: QuestDataFile) => ({
      _source: { game_version: "9.9.9" },
      [f]: (d as unknown as Record<string, unknown>)[f],
    });
    const s = await createSession(fetchJson, deps(), "me");
    expect(s).toBeInstanceOf(QuestTrackerSession);
  });

  it("rejects when a data file fetch rejects", async () => {
    const fetchJson = (f: QuestDataFile) =>
      f === "route" ? Promise.reject(new Error("HTTP 404")) : Promise.resolve({});
    await expect(createSession(fetchJson, deps(), "me")).rejects.toThrow("HTTP 404");
  });
});

describe("fillDefaults", () => {
  it("fills undefined fields and keeps set ones", () => {
    const w = { collapseFinished: false } as unknown as QuestTrackerWidget;
    fillDefaults(w);
    expect(w.collapseFinished).toBe(false);
    expect(w.anchor).toEqual({ pos: "tl", x: 5, y: 10 });
    expect(w.known).toEqual([]);
    expect(w.overrides).toEqual({});
    expect(w.dev).toBe(false);
  });

  it("drops the fields of the removed views, always-show and hotkeys", () => {
    // A config saved by the three-view build (DESIGN_UI §5.4, §5.7).
    const w = {
      defaultView: "guide",
      guideTab: "quests",
      showOptional: false,
      showLeague: true,
      alwaysShow: true,
      cycleViewKey: "Ctrl + Q",
      tickNextKey: "Ctrl + W",
    } as unknown as QuestTrackerWidget;
    fillDefaults(w);
    for (const k of [
      "defaultView",
      "guideTab",
      "showOptional",
      "showLeague",
      "alwaysShow",
      "cycleViewKey",
      "tickNextKey",
    ])
      expect(k in w, k).toBe(false);
    expect(w.collapseFinished).toBe(true);
    expect(w.overrides).toEqual({});
    expect(w.dev).toBe(false);
  });
});
