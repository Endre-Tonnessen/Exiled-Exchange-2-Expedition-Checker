// Shapes of the quest-tracker data files (`public/data/quest-tracker/*.json`) and
// of the merged `QuestData` the engine reads.
// Origin: DESIGN.md §7; quest and status shapes follow ExilePact2 (MIT).
// Read notes/quest-tracker/SOURCES.md before updating.

export interface SourceBlock {
  origin: string; // where the data came from, with URLs
  date: string; // YYYY-MM-DD
  game_version: string;
  licence?: string; // notice for MIT-derived data
  read_before_editing: string; // "notes/quest-tracker/SOURCES.md"
}

export interface ActDef {
  id: string;
  name: string;
  kind: "act" | "interlude";
  versions?: { from?: string; until?: string }; // until is exclusive
}

export interface AreaDef {
  name: string;
  act: string;
  level?: number;
  town?: boolean;
  waypoint?: boolean;
}

// An NPC line that stands in for a reward line the log never shows (no `points`
// line to prove the buff). `text` is a prefix of the line; "" means any line of that
// speaker. `area` is the code it must be said in; `measured` names the log evidence.
export interface StandIn {
  speaker: string;
  text: string;
  area: string;
  measured: string;
}

export type BuffKind = string; // "passive" | "weapon-set" | "cold-res" | "spirit" | "life" | ...

export interface BuffDef {
  id: string;
  act: string;
  areas: string[];
  source: string;
  kind: BuffKind;
  amount: number;
  texts?: { text: string; verified: "measured" | "source" }[]; // stripped, as parseLine gives
  points?: { pool: "passive" | "weapon-set"; amount: number }; // exactly one of texts / points
  standIns?: StandIn[]; // never with `points`: those lines already prove the buff
  landsIn?: string[]; // non-campaign codes (e.g. G_Endgame_Town) where its points line may land
  choiceGroup?: string;
  irreversible?: boolean;
  quest?: string;
  note?: string;
}

export type QuestStatus =
  | "locked"
  | "available"
  | "in_progress"
  | "done"
  | "skipped"
  | "unknown";

export type Signal =
  | { kind: "area"; code: string }
  | { kind: "npc"; speaker: string; area?: string; line?: string }
  | { kind: "level_up"; level: number; area: string }
  | { kind: "quest"; id: string; status: QuestStatus }
  | { kind: "points"; type: "passive" | "weapon-set"; area?: string }
  | { kind: "reward"; text: string; area?: string };

export interface QuestStep {
  id: string;
  title: string;
  text?: string;
  tip?: string;
  signals: Signal[];
}

export interface QuestDef {
  id: string;
  name: string;
  act: string;
  giver: string | null;
  zones: string[];
  rewards: { category: string; text: string }[];
  buffs?: string[];
  poe2db_type?: "Normal" | "Optional" | string;
  worth: string;
  worth_reason?: string;
  steps: QuestStep[];
  unlock: Signal[];
  start?: Signal[];
  done: Signal[];
  window_closes: Signal[];
  detection: "auto" | "partial" | "manual";
  notes?: string;
  source_url?: string;
}

export interface RouteObjective {
  id: string;
  text: string;
  optional?: boolean;
  league?: boolean;
  notes?: string;
  quests?: string[];
  buffs?: string[];
}

export interface RouteZone {
  id: string;
  area: string;
  objectives: RouteObjective[];
}

export interface QuestData {
  acts: ActDef[];
  areas: Record<string, AreaDef>;
  buffs: BuffDef[];
  quests: QuestDef[];
  route: { act: string; zones: RouteZone[] }[];
  speakers: string[];
  gameVersion: string; // lowest _source.game_version across files
}

export type QuestDataFile =
  | "acts"
  | "areas"
  | "buffs"
  | "quests"
  | "route"
  | "speakers";
