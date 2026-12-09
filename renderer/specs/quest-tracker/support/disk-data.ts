// Reads the committed quest-tracker JSON from disk for tests, the way the widget will
// fetch it (through `loadQuestData`).
// Origin: own test support. Read notes/quest-tracker/SOURCES.md before updating.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { loadQuestData } from "@/web/quest-tracker/data/load";
import type { QuestData, QuestDataFile } from "@/web/quest-tracker/data/types";

const DIR = resolve(__dirname, "..", "..", "..", "public", "data", "quest-tracker");
export const QUEST_DATA_FILES: QuestDataFile[] = [
  "acts",
  "areas",
  "buffs",
  "quests",
  "route",
  "speakers",
];

export async function readQuestFileFromDisk(f: QuestDataFile): Promise<unknown> {
  return JSON.parse(await readFile(resolve(DIR, `${f}.json`), "utf8"));
}

export async function readQuestFilesFromDisk(): Promise<Record<QuestDataFile, unknown>> {
  const out = {} as Record<QuestDataFile, unknown>;
  for (const f of QUEST_DATA_FILES) out[f] = await readQuestFileFromDisk(f);
  return out;
}

export function loadQuestDataFromDisk(): Promise<QuestData> {
  return loadQuestData(readQuestFileFromDisk);
}
