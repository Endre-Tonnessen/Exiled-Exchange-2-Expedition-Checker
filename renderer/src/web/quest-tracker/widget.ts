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
  /** Off: shown only while the overlay is open (the `invisible-on-blur` flag). */
  alwaysShow: boolean;
  cycleViewKey: string | null;
  tickNextKey: string | null;
  selected: string | null;
  known: string[];
  forgotten: string[];
  overrides: Record<string, CharacterOverrides>;
  dev: boolean;
}

/** The window-manager flags for the setting. Off hides the widget while the overlay is
 * inactive, like upstream's Library and Stopwatch widgets do. */
export function visibilityFlags(alwaysShow: boolean): string[] {
  return alwaysShow ? [] : ["invisible-on-blur"];
}

/** The panel's background. Opaque (null: keep the stock `widget-default-style` colour)
 * while the overlay is open; see-through only when the widget is shown over the game
 * without it, so the game stays visible behind. Only the background is alpha: text and
 * borders keep full strength. rgb is Tailwind gray-900, the stock colour. */
export function panelBackground(
  overlayActive: boolean,
  alwaysShow: boolean,
): string | null {
  return !overlayActive && alwaysShow ? "rgba(26, 32, 44, 0.7)" : null;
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
  w.alwaysShow ??= false;
  // `null` is a real value for the hotkeys (unbound), so only `undefined` is filled.
  if (w.cycleViewKey === undefined) w.cycleViewKey = null;
  if (w.tickNextKey === undefined) w.tickNextKey = null;
  if (w.selected === undefined) w.selected = null;
  w.known ??= [];
  w.forgotten ??= [];
  w.overrides ??= {};
  w.dev ??= false;
}
