// View-model types for the quest tracker widget (Phase 3 plan). Plain data, no Vue.
// Origin: own code. Nothing here names an act, a zone or a reward: labels come from data.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestStatus } from "../data/types";
import type { BuffStatus } from "../engine/buffs";

export type ViewId = "compact" | "buffs" | "guide";

export interface ViewSettings {
  showOptional: boolean;
  showLeague: boolean;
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

export interface TotalChip {
  kind: string;
  collected: number;
  unconfirmed: number;
  soFar: number;
  campaign: number;
}

// "inferred": proven by a stand-in line, not a reward line (DESIGN_1_0 §5.2).
export type Confirm = "log" | "hand" | "inferred" | null;

/** What a buff's label needs; also one option of a pick-unknown group. */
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
  // A choice group a stand-in proved with the pick unknown, shown as this one row:
  // every option of the group, in data order. Null for every other row.
  oneOf: BuffLabel[] | null;
}

export interface BuffActVm {
  id: string;
  name: string;
  collected: number;
  total: number;
  unconfirmed: number;
  missed: number;
  finished: boolean;
  rows: BuffRow[];
}

export interface ObjectiveRow {
  id: string;
  text: string;
  done: boolean;
  optional: boolean;
  league: boolean;
  buffs: BuffRow[];
}

export interface RouteZoneVm {
  id: string;
  area: string;
  name: string;
  level: number | null;
  state: "done" | "here" | "ahead";
  objectives: ObjectiveRow[];
}

export interface QuestRow {
  id: string;
  name: string;
  status: QuestStatus;
  worth: string;
  worthReason: string | null;
  confirm: Confirm;
}

export interface UnassignedVm {
  key: string;
  act: string;
  text: string | null;
  points: { pool: string; amount: number } | null;
  candidates: BuffRow[];
}

export interface CompactVm {
  next: (ObjectiveRow & { zone: string }) | null;
  missed: BuffRow[];
  coming: BuffRow | null;
}

export interface QuestView {
  character: string | null;
  header: HeaderVm;
  characters: CharacterOption[];
  banner: { log: string; data: string } | null;
  totals: TotalChip[];
  compact: CompactVm;
  buffActs: BuffActVm[];
  route: { act: string | null; zones: RouteZoneVm[] };
  quests: QuestRow[];
  unassigned: UnassignedVm[];
  jump: { count: number } | null;
}
