// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import type { WidgetManager } from "./interfaces";

/** Same as a widget's edit button (Widget.vue's toggleEdit): point the settings
 * window at the widget, then show it.
 *
 * Does nothing if the settings window is already open. It copies the config only
 * when it opens (SettingsWindow.vue's configClone), so that copy has no entry for a
 * widget added since and pointing it there would show nothing; closing and
 * reopening it would throw away the user's unsaved edits. */
export function openWidgetSettings(wm: WidgetManager, wmId: number): void {
  const settings = wm.widgets.value.find((w) => w.wmType === "settings");
  if (!settings || settings.wmWants === "show") return;
  wm.setFlag(settings.wmId, `settings::widget=${wmId}`, true);
  wm.show(settings.wmId);
}
