// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Pure edits behind the quest tracker settings page: reset a character's ticks, forget a
// character, restore a forgotten one. Kept out of the Vue file so they can be unit tested.
// Origin: written for this fork (quest tracker Phase 3).
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestTrackerWidget } from "./widget";

type Edited = Pick<QuestTrackerWidget, "known" | "forgotten" | "overrides">;

/** Drops the saved ticks and assignments of one character. The widget watches `overrides`
 * and reloads when they differ from its own last save (DECISIONS.md Phase 3, decision 5), so deleting the
 * key is all it takes to reach a running session. */
export function resetTicks(w: Edited, name: string): void {
  // Rebuilt rather than `delete`d (lint forbids dynamic delete); assigning the property
  // also notifies the widget's watcher in one step.
  w.overrides = Object.fromEntries(
    Object.entries(w.overrides).filter(([n]) => n !== name),
  );
}

/** Reset plus hide: the name leaves the list and the dropdown until restored. It stays in
 * `known` so "Restore" still finds it and the feed doesn't re-add it as new. */
export function forgetCharacter(w: Edited, name: string): void {
  resetTicks(w, name);
  if (!w.forgotten.includes(name)) w.forgotten.push(name);
}

/** Un-forgets a name. Its ticks were deleted when it was forgotten, so it starts fresh. */
export function restoreCharacter(w: Edited, name: string): void {
  w.forgotten = w.forgotten.filter((n) => n !== name);
}

/** Known names that are still shown, in saved order. */
export function activeCharacters(w: Pick<Edited, "known" | "forgotten">): string[] {
  return w.known.filter((n) => !w.forgotten.includes(n));
}

/** Union of the saved names and a session's, existing names first. A replay while
 * `replaying`, or after a log reset, can carry only part of the history; it must not
 * shrink the list the settings page shows. */
export function mergeKnown(existing: string[], incoming: string[]): string[] {
  return [...new Set([...existing, ...incoming])];
}
