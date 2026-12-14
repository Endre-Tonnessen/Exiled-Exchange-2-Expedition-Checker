// Checks the committed quest-tracker data files with the data validator, and that the
// validator reports each kind of fault with a file and a JSON path.
// Origin: own test. Read notes/quest-tracker/SOURCES.md before updating.
import { describe, it, expect } from "vitest";
import type { QuestDataFile } from "@/web/quest-tracker/data/types";
import { readQuestFilesFromDisk, loadQuestDataFromDisk } from "./support/disk-data";
import { validateQuestData, validatePointTotals } from "./support/validate-data";
import { miniData } from "./support/mini-data";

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
    // so Act 4 held 23. On 1.0 "Siege of Oriath" is an Act 5 quest (poe2db Act_5), so
    // it left Act 4: 22. poe2db adds no other Act 4 quest.
    expect(data.quests.filter((q) => q.act === "act4")).toHaveLength(22);
    for (const zone of data.route.find((r) => r.act === "act4")!.zones) {
      expect(data.areas[zone.area]?.act).toBe("act4");
    }
  });

  it("the route has an edge for every area the 1.0 log entered in Acts 1-4", async () => {
    const data = await loadQuestDataFromDisk();
    const edges = new Set(data.route.flatMap((r) => r.zones.map((z) => z.area)));
    // The seven codes the route lacked (RESEARCH_1_0 section 7). G2_12_1, G2_12_2
    // and G4_8a were not entered on that partial log: kept as areas, not proof of removal.
    for (const code of ["G1_3", "G1_8", "G1_9", "G2_3a", "G2_12", "G2_13", "G3_10_Airlock"]) {
      expect(edges.has(code), code).toBe(true);
    }
  });

  describe("stand-ins, areas and point totals (on mini-data copies)", () => {
    // The mini campaign as the six files. Its point sums and missing twins are not
    // the real data's, so these tests look for their own error only.
    function miniFiles(): Files {
      const d = miniData();
      const source = {
        origin: "test",
        date: "2026-12-14",
        game_version: "1.0.0",
        read_before_editing: "notes/quest-tracker/SOURCES.md",
      };
      const wrap = (key: string, value: unknown) => ({ _source: source, [key]: value });
      return {
        acts: wrap("acts", d.acts),
        areas: wrap("areas", d.areas),
        buffs: wrap("buffs", d.buffs),
        quests: wrap("quests", d.quests),
        route: wrap("route", d.route),
        speakers: wrap("speakers", d.speakers),
      } as Files;
    }
    const buffIndex = (f: Files, id: string) =>
      f.buffs.buffs.findIndex((b: { id: string }) => b.id === id);
    const standIn = { speaker: "Una", text: "", area: "G1_4", measured: "test" };

    it("rejects a stand-in whose speaker is not listed", () => {
      const f = miniFiles();
      const i = buffIndex(f, "cold");
      f.buffs.buffs[i].standIns = [{ ...standIn, speaker: "Nobody" }];
      const errors = validateQuestData(f);
      expect(errors.join("\n")).toContain(`buffs.json: buffs[${i}].standIns[0].speaker`);
    });

    it("rejects a stand-in whose area is not in areas.json", () => {
      const f = miniFiles();
      const i = buffIndex(f, "cold");
      f.buffs.buffs[i].standIns = [{ ...standIn, area: "G9_9" }];
      expect(validateQuestData(f).join("\n")).toContain(
        `buffs.json: buffs[${i}].standIns[0].area`,
      );
    });

    it("accepts a stand-in with an empty text prefix", () => {
      const f = miniFiles();
      f.buffs.buffs[buffIndex(f, "cold")].standIns = [standIn];
      expect(validateQuestData(f).filter((e) => e.includes("standIns"))).toEqual([]);
    });

    it("rejects a stand-in on a buff that has points", () => {
      const f = miniFiles();
      const i = buffIndex(f, "pts-a");
      f.buffs.buffs[i].standIns = [standIn];
      const errors = validateQuestData(f);
      expect(errors.join("\n")).toContain(`buffs[${i}].standIns`);
      expect(errors.join("\n")).toContain("points already prove it");
    });

    it("rejects two options of one choice group that both carry stand-ins", () => {
      const f = miniFiles();
      f.buffs.buffs[buffIndex(f, "ch-str")].standIns = [standIn];
      f.buffs.buffs[buffIndex(f, "ch-int")].standIns = [standIn];
      expect(validateQuestData(f).join("\n")).toContain("proven once");
    });

    it("accepts a stand-in on one option of a choice group", () => {
      const f = miniFiles();
      f.buffs.buffs[buffIndex(f, "ch-str")].standIns = [standIn];
      expect(validateQuestData(f).filter((e) => e.includes("proven once"))).toEqual([]);
    });

    it("rejects a buff with an empty areas list", () => {
      const f = miniFiles();
      const i = buffIndex(f, "cold");
      f.buffs.buffs[i].areas = [];
      expect(validateQuestData(f).join("\n")).toContain(`buffs.json: buffs[${i}].areas`);
    });

    it("accepts landsIn codes that are not in areas.json", () => {
      const f = miniFiles();
      f.buffs.buffs[buffIndex(f, "pts-a")].landsIn = ["G_Nowhere"];
      expect(validateQuestData(f).filter((e) => e.includes("landsIn"))).toEqual([]);
    });

    it("rejects a landsIn code that is a campaign area or empty", () => {
      const f = miniFiles();
      const i = buffIndex(f, "pts-a");
      f.buffs.buffs[i].landsIn = ["G1_2", ""];
      const errors = validateQuestData(f).join("\n");
      expect(errors).toContain(`buffs[${i}].landsIn[0]`);
      expect(errors).toContain(`buffs[${i}].landsIn[1]`);
    });

    it("reports standIns or landsIn that is not a list instead of throwing", () => {
      const f = miniFiles();
      const i = buffIndex(f, "cold");
      f.buffs.buffs[i].standIns = "x";
      f.buffs.buffs[i].landsIn = "y";
      const errors = validateQuestData(f).join("\n");
      expect(errors).toContain(`buffs[${i}].standIns: not a list`);
      expect(errors).toContain(`buffs[${i}].landsIn: not a list`);
    });

    it("rejects passive or weapon-set points that do not total 24", () => {
      const errors = validatePointTotals(miniFiles());
      expect(errors.join("\n")).toContain("passive points total 4");
      expect(errors.join("\n")).toContain("weapon-set points total 0");
    });
  });

  // 12 grants of 2 + 2 points over Acts 1-6 (RESEARCH_1_0 section 1): 8 in Acts 1-4, 4 in 5-6.
  it("real data: passive and weapon-set points each total 24", async () => {
    expect(validatePointTotals(await files())).toEqual([]);
  });
});
