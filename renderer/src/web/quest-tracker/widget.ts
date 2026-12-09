// Config type of the quest tracker widget and its defaults.
// Origin: written for this fork (PHASE_3_WIDGET plan, Task 4); shape follows the other
// widgets' interfaces in overlay/widgets.ts, but lives here to keep upstream files untouched.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { Anchor, Widget } from "@/web/overlay/widgets";
import type { CharacterOverrides } from "./engine/state";
import type { ViewId } from "./view/types";

export interface QuestTrackerWidget extends Widget {
  anchor: Anchor;
  defaultView: ViewId;
  guideTab: "route" | "quests" | "buffs";
  showOptional: boolean;
  showLeague: boolean;
  collapseFinished: boolean;
  cycleViewKey: string | null;
  tickNextKey: string | null;
  undoKey: string | null;
  selected: string | null;
  known: string[];
  forgotten: string[];
  overrides: Record<string, CharacterOverrides>;
  dev: boolean;
}

/** Fills each field that is `undefined`, so configs saved by older versions load.
 * Mutates in place, like the other widgets' defaults, because the config is reactive. */
export function fillDefaults(w: QuestTrackerWidget): void {
  w.anchor ??= { pos: "tl", x: 5, y: 10 };
  w.defaultView ??= "compact";
  w.guideTab ??= "route";
  w.showOptional ??= true;
  w.showLeague ??= false;
  w.collapseFinished ??= true;
  // `null` is a real value for the hotkeys (unbound), so only `undefined` is filled.
  if (w.cycleViewKey === undefined) w.cycleViewKey = null;
  if (w.tickNextKey === undefined) w.tickNextKey = null;
  if (w.undoKey === undefined) w.undoKey = null;
  if (w.selected === undefined) w.selected = null;
  w.known ??= [];
  w.forgotten ??= [];
  w.overrides ??= {};
  w.dev ??= false;
}
