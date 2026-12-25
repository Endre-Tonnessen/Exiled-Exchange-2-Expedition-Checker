// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Per-character state and saved overrides for the quest engine.
// Origin: own code (DESIGN.md §6, §7; "Decision N" is DECISIONS.md Phase 2).
// Read notes/quest-tracker/SOURCES.md before updating.

export interface ItemOverrides {
  done: boolean | null;
  skipped: boolean;
  ticks: string[];
}

// Buff items only: `quest:` and `route:` keys went with the Guide (DESIGN_UI §5.4).
export type ItemKey = `buff:${string}`;

export interface CharacterOverrides {
  items: Partial<Record<ItemKey, ItemOverrides>>;
  assign: Record<string, string>; // unassigned key -> buff id
}

export interface Unassigned {
  key: string;
  act: string;
  text?: string;
  points?: { pool: string; amount: number };
}

export interface CharacterState {
  name: string;
  cls: string | null;
  level: number | null;
  area: string | null; // last area entered, any code
  campaignArea: string | null; // last area found in areas.json
  visitedOtherThanFirst: boolean; // Decision 5
  collected: Map<string, string>; // buff id -> event key (Task 5)
  choice: Map<string, string | null>; // choice group -> buff id (Task 5)
  unassigned: Unassigned[]; // (Task 5)
  keyCounts: Map<string, number>; // identical reward keys so far (Decision 9)
  // 1.0 (DESIGN_1_0 §5.1): codes in areas.json only, so maps and hideouts never count.
  visited: Set<string>; // every campaign area code entered
  furthestAct: number; // highest actOrder entered, -1 before any; never goes back
  provenGroups: Set<string>; // choice groups a stand-in proved; the pick stays unknown
  // Log version era of the latest event attributed to this record: on an early-access
  // (4.x) log a reward line always came when a `texts` buff was taken, so there a
  // visited buff with no line was missed, not unconfirmed. False with no version line.
  earlyAccess: boolean;
}

export function newCharacter(name: string): CharacterState {
  return {
    name,
    cls: null,
    level: null,
    area: null,
    campaignArea: null,
    visitedOtherThanFirst: false,
    collected: new Map(),
    choice: new Map(),
    unassigned: [],
    keyCounts: new Map(),
    visited: new Set(),
    furthestAct: -1,
    provenGroups: new Set(),
    earlyAccess: false,
  };
}
