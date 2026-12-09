// View-model types for the quest tracker widget (Phase 3 plan). Plain data, no Vue.
// Origin: own code. Nothing here names an act, a zone or a reward: labels come from data.
// Read notes/quest-tracker/SOURCES.md before updating.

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
  soFar: number;
  campaign: number;
}

export type Confirm = "log" | "hand" | null;
