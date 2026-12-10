// Checks the committed quest-tracker data files with the data validator, and that the
// validator reports each kind of fault with a file and a JSON path.
// Origin: own test. Read notes/quest-tracker/SOURCES.md before updating.
import { describe, it, expect } from "vitest";
import type { QuestDataFile } from "@/web/quest-tracker/data/types";
import { readQuestFilesFromDisk, loadQuestDataFromDisk } from "./support/disk-data";
import { validateQuestData } from "./support/validate-data";

// Arbitrary JSON, mutated by the tests to provoke each validator error.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Files = Record<QuestDataFile, any>;

async function files(): Promise<Files> {
  // deep copy, so a test can break its own copy
  return JSON.parse(JSON.stringify(await readQuestFilesFromDisk())) as Files;
}

describe("quest-tracker data validator", () => {
  it("committed data is valid", async () => {
    expect(validateQuestData(await files())).toEqual([]);
  });

  it("reports a bad area with its path", async () => {
    const f = await files();
    f.quests.quests[0].done[0].code = "G1_99";
    const errors = validateQuestData(f);
    expect(errors.some((e) => e.includes("quests.json: quests[0].done[0].code"))).toBe(
      true,
    );
    expect(errors.join("\n")).toContain('unknown area "G1_99"');
  });

  it("reports a duplicate buff id", async () => {
    const f = await files();
    f.buffs.buffs.push(JSON.parse(JSON.stringify(f.buffs.buffs[0])));
    const errors = validateQuestData(f);
    expect(errors.some((e) => e.startsWith("buffs.json:") && /duplicate/.test(e))).toBe(
      true,
    );
  });

  it("reports a reward text with markup", async () => {
    const f = await files();
    f.buffs.buffs[0].texts = [{ text: "+30 to [Spirit|Spirit]", verified: "source" }];
    const errors = validateQuestData(f);
    expect(errors.some((e) => e.startsWith("buffs.json: buffs[0].texts[0]"))).toBe(true);
  });

  it("reports a buff with both texts and points", async () => {
    const f = await files();
    f.buffs.buffs[0].points = { pool: "passive", amount: 2 };
    const errors = validateQuestData(f);
    expect(errors.some((e) => e.startsWith("buffs.json: buffs[0]"))).toBe(true);
  });

  it("reports a passive points buff without its weapon-set twin", async () => {
    const f = await files();
    f.buffs.buffs = f.buffs.buffs.filter((b: { id: string }) => b.id !== "weapon-set-lute");
    const errors = validateQuestData(f);
    expect(
      errors.some((e) => e.startsWith("buffs.json:") && e.includes("no weapon-set twin")),
    ).toBe(true);
  });

  it("reports a missing _source", async () => {
    const f = await files();
    delete f.acts._source;
    const errors = validateQuestData(f);
    expect(errors.some((e) => e.startsWith("acts.json:") && e.includes("_source"))).toBe(
      true,
    );
  });

  it("reports an npc signal whose speaker is not listed", async () => {
    const f = await files();
    f.speakers.speakers = [];
    const errors = validateQuestData(f);
    expect(errors.some((e) => e.startsWith("quests.json:") && e.includes("speaker"))).toBe(
      true,
    );
  });

  it("act 1 counts", async () => {
    const data = await loadQuestDataFromDisk();
    expect(data.quests.filter((q) => q.act === "act1")).toHaveLength(20);
    for (const zone of data.route.find((r) => r.act === "act1")!.zones) {
      expect(data.areas[zone.area]?.act).toBe("act1");
    }
  });

  it("act 2 counts", async () => {
    const data = await loadQuestDataFromDisk();
    // ExilePact2's 15; poe2db's Act 2 table adds no quest that Act 1 lacks.
    expect(data.quests.filter((q) => q.act === "act2")).toHaveLength(15);
    for (const zone of data.route.find((r) => r.act === "act2")!.zones) {
      expect(data.areas[zone.area]?.act).toBe("act2");
    }
  });

  it("act 3 counts", async () => {
    const data = await loadQuestDataFromDisk();
    // ExilePact2's 10; poe2db's Act 3 table adds none that Act 1 lacks (Ancient
    // Beacons and The Runeseeker are in the Act 1 data).
    expect(data.quests.filter((q) => q.act === "act3")).toHaveLength(10);
    for (const zone of data.route.find((r) => r.act === "act3")!.zones) {
      expect(data.areas[zone.area]?.act).toBe("act3");
    }
  });

  it("act 4 counts", async () => {
    const data = await loadQuestDataFromDisk();
    // ExilePact2 lists 24; its The Runeseeker is already in the Act 1 data (poe2db),
    // so Act 4 holds 23. poe2db adds no other Act 4 quest.
    expect(data.quests.filter((q) => q.act === "act4")).toHaveLength(23);
    for (const zone of data.route.find((r) => r.act === "act4")!.zones) {
      expect(data.areas[zone.area]?.act).toBe("act4");
    }
  });
});
