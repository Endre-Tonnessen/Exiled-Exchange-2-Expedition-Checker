// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Shared (main <-> renderer) types and the marker filter for the quest tracker's
// Client.txt reader. Origin: written for this fork from notes/quest-tracker/DESIGN.md
// section 5.1; the marker list is the set of log substrings the tracker needs.
// Read notes/quest-tracker/SOURCES.md before updating.

/** Substrings of the Client.txt lines the quest tracker cares about (DESIGN 5.1). */
export const QUEST_LOG_MARKERS: readonly string[] = [
  "Generating level",
  "has received",
  "has lost",
  "Skill Point",
  "is now level",
  "has joined the area",
  "has left the area",
  "Async connecting to",
  "***** LOG FILE OPENING",
  "User agent: PoE",
];

/**
 * NPC speaker prefixes whose lines stand in for a missed reward line (the data's
 * `standIns[].speaker`; RESEARCH_1_0 section 6 measured which speakers do). The
 * leading "] " and trailing ": " keep chat out: player chat is logged as
 * "#Name: " / "@Name: ", never "] Name: ". renderer/specs/quest-tracker/data.test.ts
 * keeps this list in step with buffs.json.
 */
export const QUEST_LOG_SPEAKER_MARKERS: readonly string[] = [
  "] The King in the Mists: ",
  "] Beira of the Rotten Pack: ",
  "] BlackJaw: ",
  "] Ignagduk, the Bog Witch: ",
  "] Hinekora: ",
];

export function isQuestLogMarker(line: string): boolean {
  for (const marker of QUEST_LOG_MARKERS) {
    if (line.includes(marker)) return true;
  }
  for (const marker of QUEST_LOG_SPEAKER_MARKERS) {
    if (line.includes(marker)) return true;
  }
  return false;
}

export type QuestLogStatus =
  | "off"
  | "no-file"
  | "replaying"
  | "following"
  | "error";

export type QuestLogMessage =
  | {
      kind: "snapshot";
      clientId: string;
      generation: number;
      status: QuestLogStatus;
      lines: string[];
    }
  | { kind: "live"; generation: number; from: number; lines: string[] }
  | { kind: "reset"; generation: number; status: QuestLogStatus };
