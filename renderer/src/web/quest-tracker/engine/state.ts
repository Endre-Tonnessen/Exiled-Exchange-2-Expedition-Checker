// Per-character state and saved overrides for the quest engine.
// Origin: own code (DESIGN.md §6, §7; "Decision N" is DECISIONS.md Phase 2).
// Read notes/quest-tracker/SOURCES.md before updating.

export interface ItemOverrides {
  done: boolean | null;
  skipped: boolean;
  ticks: string[];
}

export type ItemKey = `quest:${string}` | `buff:${string}` | `route:${string}`;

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
  evidence: Map<string, Set<string>>; // quest id -> signal ids (Task 4)
  collected: Map<string, string>; // buff id -> event key (Task 5)
  choice: Map<string, string | null>; // choice group -> buff id (Task 5)
  unassigned: Unassigned[]; // (Task 5)
  keyCounts: Map<string, number>; // identical reward keys so far (Decision 9)
  routeIndex: number | null; // (Task 6)
}

export function newCharacter(name: string): CharacterState {
  return {
    name,
    cls: null,
    level: null,
    area: null,
    campaignArea: null,
    visitedOtherThanFirst: false,
    evidence: new Map(),
    collected: new Map(),
    choice: new Map(),
    unassigned: [],
    keyCounts: new Map(),
    routeIndex: null,
  };
}
