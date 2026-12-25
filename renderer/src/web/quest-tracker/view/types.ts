// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// View-model types for the quest tracker widget (Phase 3 plan; one screen, DESIGN_UI).
// Plain data, no Vue.
// Origin: own code. Nothing here names an act, a zone or a reward: labels come from data.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { BuffStatus } from "../engine/buffs";

export interface ViewSettings {
  collapseFinished: boolean;
}

export interface ViewInput {
  selected: string | null;
  forgotten: readonly string[];
  settings: ViewSettings;
}

export interface CharacterOption {
  name: string;
  active: boolean;
  pinned: boolean;
}

export interface HeaderVm {
  name: string | null;
  unsure: boolean;
  pinned: boolean;
  cls: string | null;
  act: string | null; // acts.json display name of the character's campaign area
  zone: string | null; // areas.json name of campaignArea
  level: number | null;
  zoneLevel: number | null;
  underLevel: boolean;
}

// "inferred": proven by a stand-in line, not a reward line (DESIGN_1_0 §5.2).
export type Confirm = "log" | "hand" | "inferred" | null;

/** What a buff's label needs; also one option of a choice group. */
export type BuffLabel = Pick<BuffRow, "text" | "kind" | "amount">;

export interface BuffRow {
  id: string;
  text: string | null; // null: the widget shows "+<amount> <kind label>"
  kind: string;
  amount: number;
  where: string; // areas.json names of the buff's areas, joined
  source: string;
  status: BuffStatus;
  confirm: Confirm;
  choice: boolean;
  goBack: string | null; // missed only: areas.json name of areas[0]
  ids: string[]; // every buff id this row stands for (flip and pick targets)
  also: BuffLabel[]; // labels merged after this one (a passive/weapon-set pair)
  options: BuffOption[] | null; // a choice group: every option in data order
  act: string; // acts.json display name of the buff's act
}

export interface BuffOption extends BuffLabel {
  id: string;
  picked: boolean;
}

/** The status block on top of the screen (DESIGN_UI §5.2). */
export interface StatusVm {
  missed: BuffRow[]; // status "missed" only, in play order
  next: BuffRow | null; // the "here" row, else the first "ahead" row in route order
  after: BuffRow[]; // up to 2 "ahead" rows after `next`, route order
  moreInAct: number; // further "ahead" rows in next's act beyond `after`
  campaignDone: boolean; // no row is "here" or "ahead"
}

export interface BuffActVm {
  id: string;
  name: string;
  collected: number;
  done: number; // rows collected or unconfirmed (assumed taken)
  total: number;
  unconfirmed: number;
  missed: number;
  finished: boolean;
  rows: BuffRow[];
}

export interface UnassignedVm {
  key: string;
  act: string;
  text: string | null;
  points: { pool: string; amount: number } | null;
  candidates: BuffRow[];
}

export interface QuestView {
  character: string | null;
  header: HeaderVm;
  characters: CharacterOption[];
  banner: { log: string; data: string } | null;
  status: StatusVm;
  buffActs: BuffActVm[];
  unassigned: UnassignedVm[];
}
