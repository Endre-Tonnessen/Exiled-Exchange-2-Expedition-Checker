// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Adding the Expedition widget from the widget menu opens its settings, because
// the first thing a new widget needs is its capture region placed over the
// reward column - and the settings tab is where the green region box lives
// (owner, 2026-12-15). Before this, a new widget sat on a default region until
// the user went looking for its settings.

import { isDuplicate } from "../overlay/keep-one-copy";
import type { Widget } from "../overlay/widgets";

/**
 * Whose settings to open when this widget is set up, or null for none.
 *
 * Only for a widget just added from the menu ("uninitialized"): a widget loaded at
 * app start opens nothing. Must be read before the widget's own init clears its
 * flags. A second copy removes itself (keepOneCopy), so the user asking for the
 * widget again gets the existing one's settings - its region is the one that counts.
 */
export function settingsToOpenOnAdd(widgets: readonly Widget[], self: Widget): number | null {
  if (self.wmFlags[0] !== "uninitialized") return null;
  if (!isDuplicate(widgets, self)) return self.wmId;
  const older = widgets
    .filter((w) => w.wmType === self.wmType && w.wmId < self.wmId)
    .reduce((a, b) => (b.wmId < a.wmId ? b : a));
  return older.wmId;
}
