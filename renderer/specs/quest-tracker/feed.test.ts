// Tests for QuestLogFeed (ordering races between snapshot, live batches and resets).
// Origin: written for this fork; lines are invented. Covers DECISIONS.md Phase 1, decision 2.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect, vi } from "vitest";
import { QuestLogFeed } from "@/web/quest-tracker/log/feed";

function setup() {
  const replays: string[][] = [];
  const live: string[][] = [];
  const statuses: string[] = [];
  const requestResync = vi.fn();
  const feed = new QuestLogFeed("me", {
    onReplay: (l) => replays.push(l),
    onLive: (l) => live.push(l),
    onStatus: (s) => statuses.push(s),
    requestResync,
  });
  return { feed, replays, live, statuses, requestResync };
}
const lines = (from: number, n: number) =>
  Array.from({ length: n }, (_, i) => `Testa ${from + i}`);

describe("QuestLogFeed", () => {
  it("start requests a resync", () => {
    const t = setup();
    t.feed.start();
    expect(t.requestResync).toHaveBeenCalledTimes(1);
  });

  it("ignores other clients' snapshots", () => {
    const t = setup();
    t.feed.handle({
      kind: "snapshot",
      clientId: "other",
      generation: 1,
      status: "following",
      lines: lines(0, 3),
    });
    expect(t.replays).toEqual([]);
    expect(t.statuses).toEqual([]);
  });

  it("live before snapshot is dropped, snapshot then live in order", () => {
    const t = setup();
    t.feed.handle({ kind: "live", generation: 1, from: 0, lines: lines(0, 2) });
    expect(t.live).toEqual([]);
    expect(t.requestResync).not.toHaveBeenCalled();
    t.feed.handle({
      kind: "snapshot",
      clientId: "me",
      generation: 1,
      status: "following",
      lines: lines(0, 2),
    });
    t.feed.handle({ kind: "live", generation: 1, from: 2, lines: lines(2, 2) });
    expect(t.replays).toEqual([lines(0, 2)]);
    expect(t.statuses).toEqual(["following"]);
    expect(t.live).toEqual([lines(2, 2)]);
  });

  it("overlapping live batch passes only the new tail", () => {
    const t = setup();
    t.feed.handle({
      kind: "snapshot",
      clientId: "me",
      generation: 1,
      status: "following",
      lines: lines(0, 5),
    });
    t.feed.handle({ kind: "live", generation: 1, from: 3, lines: lines(3, 4) });
    expect(t.live).toEqual([lines(5, 2)]);
    // a fully covered batch passes nothing
    t.feed.handle({ kind: "live", generation: 1, from: 3, lines: lines(3, 2) });
    expect(t.live).toEqual([lines(5, 2)]);
  });

  it("gap requests resync", () => {
    const t = setup();
    t.feed.handle({
      kind: "snapshot",
      clientId: "me",
      generation: 1,
      status: "following",
      lines: lines(0, 2),
    });
    t.feed.handle({ kind: "live", generation: 1, from: 4, lines: lines(4, 1) });
    expect(t.requestResync).toHaveBeenCalledTimes(1);
    expect(t.live).toEqual([]);
  });

  it("new generation on reset or live requests resync", () => {
    const t = setup();
    t.feed.handle({
      kind: "snapshot",
      clientId: "me",
      generation: 1,
      status: "following",
      lines: lines(0, 2),
    });
    t.feed.handle({ kind: "live", generation: 2, from: 0, lines: lines(0, 1) });
    expect(t.requestResync).toHaveBeenCalledTimes(1);
    t.feed.handle({ kind: "reset", generation: 2, status: "following" });
    expect(t.requestResync).toHaveBeenCalledTimes(2);
    expect(t.statuses).toEqual(["following", "following"]);
    // same-generation reset does not resync
    t.feed.handle({ kind: "reset", generation: 1, status: "error" });
    expect(t.requestResync).toHaveBeenCalledTimes(2);
    expect(t.statuses.at(-1)).toBe("error");
  });

  it("a snapshot taken mid-replay is refreshed by the same-generation reset", () => {
    const t = setup();
    t.feed.handle({
      kind: "snapshot",
      clientId: "me",
      generation: 1,
      status: "replaying",
      lines: lines(0, 2),
    });
    t.feed.handle({ kind: "reset", generation: 1, status: "following" });
    expect(t.requestResync).toHaveBeenCalledTimes(1);
    t.feed.handle({
      kind: "snapshot",
      clientId: "me",
      generation: 1,
      status: "following",
      lines: lines(0, 5),
    });
    expect(t.replays).toEqual([lines(0, 2), lines(0, 5)]);
    // once complete, a same-generation reset no longer resyncs
    t.feed.handle({ kind: "reset", generation: 1, status: "following" });
    expect(t.requestResync).toHaveBeenCalledTimes(1);
  });
});
