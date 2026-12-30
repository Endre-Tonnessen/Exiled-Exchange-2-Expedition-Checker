// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// "Add once" rule for widgets that must exist at most once (quest tracker).
// Origin: written for this fork (notes/quest-tracker/DECISIONS.md, Phase 3, 1-2). Upstream's
// `instances: "multi"` lets the widget menu add any number; a copy that finds an older
// one of its own type removes itself, so "on" = the widget exists, "off" = deleted.
// Expedition is an add-once widget instead (add-once.ts): off keeps its settings. It still calls
// this for old settings files that hold two copies.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { Widget } from "./widgets";
import type { WidgetManager } from "./interfaces";

/** True when another widget of the same type has a lower `wmId` (an older copy). */
export function isDuplicate(widgets: readonly Widget[], self: Widget): boolean {
  return widgets.some((w) => w.wmType === self.wmType && w.wmId < self.wmId);
}

/** Call at setup. On a duplicate, removes `self` on the next tick and returns false.
 * Deferred because the widget list is being rendered while the component sets up. */
export function keepOneCopy(self: Widget, wm: WidgetManager): boolean {
  if (!isDuplicate(wm.widgets.value, self)) return true;
  // Ordering matters: this microtask is queued during the child's setup, before
  // OverlayWindow's `onMounted` -> `nextTick` -> `pushHostConfig`. Microtasks run FIFO,
  // so the startup push already sees the widget list without the duplicate.
  Promise.resolve().then(() => wm.remove(self.wmId));
  return false;
}
