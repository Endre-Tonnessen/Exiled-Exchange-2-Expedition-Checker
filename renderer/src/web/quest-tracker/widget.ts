// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Config type of the quest tracker widget and its defaults.
// Origin: written for this fork (quest tracker Phase 3); shape follows the other
// widgets' interfaces in overlay/widgets.ts, but lives here to keep upstream files untouched.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { Anchor, Widget } from "@/web/overlay/widgets";
import type { CharacterOverrides } from "./engine/state";

export interface QuestTrackerWidget extends Widget {
  anchor: Anchor;
  collapseFinished: boolean;
  selected: string | null;
  known: string[];
  forgotten: string[];
  overrides: Record<string, CharacterOverrides>;
  dev: boolean;
}

// Fields of the three-view build (Compact/Buffs/Guide, always-show, two hotkeys) that the
// one screen dropped (DESIGN_UI §5.4, §5.7).
interface RemovedFields {
  defaultView?: unknown;
  guideTab?: unknown;
  showOptional?: unknown;
  showLeague?: unknown;
  alwaysShow?: unknown;
  cycleViewKey?: unknown;
  tickNextKey?: unknown;
}

/** Fills each field that is `undefined`, so configs saved by older versions load, and
 * deletes the removed ones so they leave the saved config on its next save.
 * Mutates in place, like the other widgets' defaults, because the config is reactive. */
export function fillDefaults(w: QuestTrackerWidget): void {
  const old = w as QuestTrackerWidget & RemovedFields;
  delete old.defaultView;
  delete old.guideTab;
  delete old.showOptional;
  delete old.showLeague;
  delete old.alwaysShow;
  delete old.cycleViewKey;
  delete old.tickNextKey;
  w.anchor ??= { pos: "tl", x: 5, y: 10 };
  w.collapseFinished ??= true;
  if (w.selected === undefined) w.selected = null;
  w.known ??= [];
  w.forgotten ??= [];
  w.overrides ??= {};
  w.dev ??= false;
}
