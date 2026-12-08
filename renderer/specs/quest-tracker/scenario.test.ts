// Tests for the ScenarioLog fake-log builder: its output must parse as intended.
// Lines are invented; prefix shape copied from the measured line fixtures.
// Read notes/quest-tracker/SOURCES.md before updating.
import { describe, it, expect } from "vitest";
import { parseLine } from "@/web/quest-tracker/log/parse-line";
import { ScenarioLog, splitEvery } from "@/web/quest-tracker/dev/scenario";
import type { ChatChannel } from "@/web/quest-tracker/dev/scenario";

describe("ScenarioLog", () => {
  it("parses to the expected events", () => {
    const s = new ScenarioLog()
      .launch()
      .newCharacter()
      .levelUp("Testa", "Witch", 2)
      .receive("Testa", "+10% to [Resistances|Cold Resistance]")
      .points(1);
    const events = s
      .lines()
      .map((l) => parseLine(l))
      .filter((e) => e !== null);
    expect(events.map((e) => e.kind)).toEqual([
      "boundary",
      "version",
      "boundary",
      "area",
      "level",
      "received",
      "points",
    ]);
    expect(events[0]).toMatchObject({ kind: "boundary", cause: "launch" });
    expect(events[2]).toMatchObject({ kind: "boundary", cause: "connect" });
    expect(events[3]).toMatchObject({ kind: "area", code: "G1_1", level: 1 });
    expect(events[4]).toMatchObject({ kind: "level", name: "Testa", cls: "Witch", level: 2 });
    expect(events[5]).toMatchObject({ kind: "received", stat: "+10% to Cold Resistance" });
    expect(events[6]).toMatchObject({ kind: "points", pool: "passive", amount: 1 });
  });

  it("chat and noise never parse", () => {
    const channels: ChatChannel[] = ["local", "global", "party", "trade", "guild", "whisper"];
    const s = new ScenarioLog();
    for (const c of channels) {
      s.chat(c, "Brannoch", "Testa has received +30 to [Spirit|Spirit].");
    }
    s.noise();
    expect(s.lines().length).toBeGreaterThan(channels.length);
    for (const l of s.lines()) expect(parseLine(l)).toBeNull();
    expect(s.lines()[0]).toContain("[fake] ");
  });

  it("splitEvery round-trips", () => {
    const t = new ScenarioLog().launch().newCharacter().noise().text();
    expect(splitEvery(t, 7).join("")).toBe(t);
    expect(splitEvery(t, 7).every((p) => p.length <= 7)).toBe(true);
  });

  it("towns get seed 1", () => {
    const e = parseLine(new ScenarioLog().enter("G1_town").lines()[0]);
    expect(e).toMatchObject({ kind: "area", code: "G1_town", seed: 1 });
  });

  it("party, loss and text format", () => {
    const s = new ScenarioLog()
      .partyJoin("Mira Vale")
      .partyLeave("Ölvir")
      .lose("Testa", "+1 [Charm] Slot")
      .points(2, "Weapon Set Passive");
    expect(s.lines().map((l) => parseLine(l)?.kind)).toEqual([
      "party",
      "party",
      "lost",
      "points",
    ]);
    expect(s.text().endsWith("\r\n")).toBe(true);
    expect(s.text().split("\r\n").length).toBe(s.lines().length + 1);
  });
});
