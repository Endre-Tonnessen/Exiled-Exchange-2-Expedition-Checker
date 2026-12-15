// Tests for the quest-tracker log line parser, driven by invented-name line fixtures.
// Line shapes were measured on a real log (counts only); see notes/quest-tracker/DESIGN.md §15.
// Read notes/quest-tracker/SOURCES.md before updating.
import { describe, it, expect } from "vitest";
import { parseLine, stripMarkup } from "@/web/quest-tracker/log/parse-line";
import { readLineFixture } from "./support/fixtures";

const SPEAKERS: ReadonlySet<string> = new Set(["Vessa"]);
const parseAll = (name: string) =>
  readLineFixture(name).map((l) => parseLine(l, SPEAKERS));

describe("area", () => {
  it("parses zone entries and rejects lookalikes", () => {
    expect(parseAll("area")).toEqual([
      {
        at: "2026/01/02 03:04:05",
        kind: "area",
        code: "G1_town",
        level: 15,
        seed: 1,
      },
      {
        at: "2026/01/02 03:10:41",
        kind: "area",
        code: "G3_10_Airlock",
        level: 68,
        seed: 987654321,
      },
      {
        at: "2026/01/02 03:11:00",
        kind: "area",
        code: "Hideout_Shrine",
        level: 1,
        seed: 77,
      },
      null,
      null,
    ]);
  });

  it("ignores a trailing carriage return", () => {
    const line = readLineFixture("area")[0] + "\r";
    expect(parseLine(line)).toEqual({
      at: "2026/01/02 03:04:05",
      kind: "area",
      code: "G1_town",
      level: 15,
      seed: 1,
    });
  });
});

describe("boundary", () => {
  it("parses connects and log openings", () => {
    expect(parseAll("boundary")).toEqual([
      { at: "2026/01/02 03:04:05", kind: "boundary", cause: "connect" },
      { at: "2026/01/02 03:00:00", kind: "boundary", cause: "launch" },
      { at: null, kind: "boundary", cause: "launch" },
      null,
    ]);
  });
});

describe("received", () => {
  it("parses rewards, strips markup, rejects chat", () => {
    const at = "2026/01/02 03:04:05";
    expect(parseAll("received")).toEqual([
      {
        at,
        kind: "received",
        name: "Testa",
        stat: "+10% to Cold Resistance",
      },
      { at, kind: "received", name: "Testa", stat: "+1 Charm Slot" },
      { at, kind: "received", name: "Mira Vale", stat: "+30 to Spirit" },
      {
        at: "2026/01/02 03:04:06",
        kind: "received",
        name: "Ölvir",
        stat: "+30 to Spirit",
      },
      null,
      null,
    ]);
  });
});

describe("lost", () => {
  it("parses swapped rewards, rejects chat", () => {
    const at = "2026/01/02 03:04:05";
    expect(parseAll("lost")).toEqual([
      { at, kind: "lost", name: "Testa", stat: "+10% to Cold Resistance" },
      { at, kind: "lost", name: "Ölvir", stat: "+1 Charm Slot" },
      null,
      null,
    ]);
  });
});

describe("points", () => {
  it("parses amounts and pools, rejects chat", () => {
    const at = "2026/01/02 03:04:05";
    expect(parseAll("points")).toEqual([
      { at, kind: "points", pool: "passive", amount: 1 },
      { at, kind: "points", pool: "passive", amount: 2 },
      { at, kind: "points", pool: "weapon-set", amount: 1 },
      { at, kind: "points", pool: "other", amount: 1 },
      { at, kind: "points", pool: "other", amount: 1 },
      null,
      null,
    ]);
  });
});

describe("level", () => {
  it("parses level-ups, rejects chat", () => {
    const at = "2026/01/02 03:04:05";
    expect(parseAll("level")).toEqual([
      { at, kind: "level", name: "Testa", cls: "Ranger", level: 12 },
      { at, kind: "level", name: "Mira Vale", cls: "Pathfinder", level: 45 },
      { at, kind: "level", name: "Ölvir", cls: "Warrior", level: 7 },
      null,
      null,
    ]);
  });
});

describe("party", () => {
  it("parses joins and leaves, rejects chat", () => {
    const at = "2026/01/02 03:04:05";
    expect(parseAll("party")).toEqual([
      { at, kind: "party", name: "Brannoch", action: "joined" },
      { at, kind: "party", name: "Mira Vale", action: "left" },
      { at, kind: "party", name: "Ölvir", action: "joined" },
      null,
    ]);
  });
});

describe("version", () => {
  it("parses the user-agent line behind the HTTP2 tag, rejects chat", () => {
    expect(parseAll("version")).toEqual([
      { at: "2026/01/02 03:00:01", kind: "version", version: "9.9.9" },
      null,
    ]);
  });
});

describe("npc", () => {
  it("parses allowlisted speakers only, never chat", () => {
    const at = "2026/01/02 03:04:05";
    expect(parseAll("npc")).toEqual([
      { at, kind: "npc", speaker: "Vessa", text: "Welcome, exile." },
      { at, kind: "npc", speaker: "Vessa", text: "Note: stay close." },
      null,
      null,
      null,
    ]);
  });

  it("returns null for every speaker line without an allowlist", () => {
    expect(readLineFixture("npc").map((l) => parseLine(l))).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("noise", () => {
  it("returns null for engine noise, continuations and whispers", () => {
    const parsed = parseAll("noise");
    expect(parsed).toHaveLength(5);
    expect(parsed.every((p) => p === null)).toBe(true);
  });
});

describe("stripMarkup", () => {
  it("keeps the display half of [A|B]", () => {
    expect(stripMarkup("+10% to [Resistances|Cold Resistance]")).toBe(
      "+10% to Cold Resistance",
    );
  });

  it("keeps a bare [A]", () => {
    expect(stripMarkup("+1 [Charm] Slot")).toBe("+1 Charm Slot");
  });

  it("leaves text without markup alone", () => {
    expect(stripMarkup("+5 to Life")).toBe("+5 to Life");
  });
});
