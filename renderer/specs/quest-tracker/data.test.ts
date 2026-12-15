// Tests for the data loader, version compare and quest index (DESIGN §5).
// Origin: written for this fork; data is the invented mini-data.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { compareVersions } from "@/web/quest-tracker/data/version";
import { loadQuestData } from "@/web/quest-tracker/data/load";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import type { QuestDataFile } from "@/web/quest-tracker/data/types";
import { miniData } from "./support/mini-data";
import { readQuestFileFromDisk } from "./support/disk-data";
import { QUEST_LOG_SPEAKER_MARKERS, isQuestLogMarker } from "@ipc/quest-log";

describe("speaker markers (main's prefilter)", () => {
  it("forward every stand-in speaker the real buffs.json uses", async () => {
    const buffs = (await readQuestFileFromDisk("buffs")) as {
      buffs: Array<{ standIns?: Array<{ speaker: string }> }>;
    };
    // Vacuous until the data has standIns; it guards later edits of either side.
    for (const b of buffs.buffs) {
      for (const s of b.standIns ?? []) {
        expect(QUEST_LOG_SPEAKER_MARKERS).toContain(`] ${s.speaker}: `);
      }
    }
  });

  it("forwards NPC speech but not chat", () => {
    expect(
      isQuestLogMarker("2026/01/02 03:04:05 1 abcdef12 [INFO Client 1] Hinekora: The cycle ..."),
    ).toBe(true);
    expect(
      isQuestLogMarker("2026/01/02 03:04:05 1 abcdef12 [INFO Client 1] #Hinekora: hi"),
    ).toBe(false);
  });
});

describe("compareVersions", () => {
  it("orders letter suffixes and numeric parts", () => {
    expect(compareVersions("4.5.5d", "4.5.5c")).toBeGreaterThan(0);
    expect(compareVersions("4.5.5c", "4.5.5")).toBeGreaterThan(0);
    expect(compareVersions("4.5.5", "4.5.3")).toBeGreaterThan(0);
    expect(compareVersions("4.10.0", "4.9.9")).toBeGreaterThan(0);
    expect(compareVersions("4.5.3", "4.5.3")).toBe(0);
    expect(compareVersions("4.5.3", "4.5.5")).toBeLessThan(0);
  });
});

describe("loadQuestData", () => {
  it("takes the lowest _source.game_version across the files", async () => {
    const src = (v: string) => ({
      origin: "test",
      date: "2026-01-01",
      game_version: v,
      read_before_editing: "notes/quest-tracker/SOURCES.md",
    });
    const files: Record<QuestDataFile, unknown> = {
      acts: { _source: src("4.5.5"), acts: [] },
      areas: { _source: src("4.5.3"), areas: {} },
      buffs: { _source: src("4.5.5"), buffs: [] },
      quests: { _source: src("4.5.5"), quests: [] },
      route: { _source: src("4.5.5"), route: [] },
      speakers: { _source: src("4.5.5"), speakers: ["Una"] },
    };
    const d = await loadQuestData(async (f) => files[f]);
    expect(d.gameVersion).toBe("4.5.3");
    expect(d.speakers).toEqual(["Una"]);
  });
});

describe("indexQuestData", () => {
  const idx = indexQuestData(miniData());
  it("maps areas to acts and towns", () => {
    expect(idx.areaAct("G2_1")).toBe("a2");
    expect(idx.areaAct("Hideout1")).toBeNull();
    expect(idx.isTown("G1_town")).toBe(true);
    expect(idx.isTown("G1_1")).toBe(false);
  });
  it("flattens the route", () => {
    expect(idx.edges.map((e) => e.area)).toEqual([
      "G1_1",
      "G1_town",
      "G1_2",
      "G1_3",
      "G1_4",
      "G1_5",
    ]);
    expect(idx.firstArea).toBe("G1_1");
    expect(idx.edges[0].act).toBe("a1");
  });
  it("indexes buffs, quests and speakers", () => {
    expect(idx.buffsByText.get("+10% to Cold Resistance")?.[0].id).toBe("cold");
    expect(idx.pointBuffs.map((b) => b.id)).toEqual(["pts-a", "pts-b"]);
    expect(idx.questById.get("q-auto")?.name).toBeTruthy();
    expect(idx.speakers.has("Una")).toBe(true);
    expect(idx.actOrder.get("a2")).toBe(1);
  });
});
