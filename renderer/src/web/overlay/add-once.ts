// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// A widget kind that exists at most once and keeps its settings when removed. Declare it
// with `addOnce: true` beside `instances: "multi"` (which is what lists it under "+").
//
// In this app a widget's existence is both its on/off switch and the place its settings
// live, so removing one used to lose them all. For this kind, OverlayWindow turns the widget
// off in place instead: it stays in the config, isn't mounted, and gets no hotkeys
// (getConfigForHost). "+" turns the same widget on again.
//
// What the widget itself must do: stop its timers and Host.onEvent listeners in onUnmounted,
// as a listener left behind works on for a widget that is gone. It can't use "menu::skip" for
// itself; turning it on removes that flag.
//
// Work in main/ that looks for a widget by itself, outside the widget loop in
// getConfigForHost, must check isOff() too.

import type { Widget, WidgetSpec } from "./widgets";

export const OFF_FLAG = "widget::off";
/** Upstream's flag for a widget without a button in the widget menu. */
const NO_MENU_BUTTON = "menu::skip";

const withoutOffFlags = (flags: Widget["wmFlags"]) =>
  flags.filter((flag) => flag !== OFF_FLAG && flag !== NO_MENU_BUTTON);

export function isOff(widget: Pick<Widget, "wmFlags">): boolean {
  return widget.wmFlags.includes(OFF_FLAG);
}

/**
 * Remove was pressed. True: the widget is turned off in place. False: the caller must
 * delete it - an ordinary widget, or an extra copy, which removes itself through the same
 * call (keep-one-copy.ts) and would otherwise stay behind as a second one.
 */
export function turnOff(
  widgets: readonly Widget[],
  wmId: number,
  spec?: WidgetSpec,
): boolean {
  const widget = widgets.find((w) => w.wmId === wmId);
  if (!widget || !spec?.addOnce) return false;
  if (widgets.some((w) => w.wmType === widget.wmType && w.wmId !== wmId))
    return false;
  widget.wmWants = "hide";
  widget.wmFlags = [
    ...withoutOffFlags(widget.wmFlags),
    OFF_FLAG,
    NO_MENU_BUTTON,
  ];
  return true;
}

/**
 * "+" was pressed. The widget that already exists, now on, or null: the caller must
 * create one.
 */
export function turnOn(
  widgets: readonly Widget[],
  wmType: string,
  spec?: WidgetSpec,
): { widget: Widget; wasOff: boolean } | null {
  if (!spec?.addOnce) return null;
  const [widget] = widgets
    .filter((w) => w.wmType === wmType)
    .sort((a, b) => a.wmId - b.wmId);
  if (!widget) return null;
  const wasOff = isOff(widget);
  if (wasOff) widget.wmFlags = withoutOffFlags(widget.wmFlags);
  return { widget, wasOff };
}
