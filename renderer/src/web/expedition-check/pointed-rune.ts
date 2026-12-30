// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Which rune's name is under the mouse: written by the names, read by the one pop-up of the
// widget. A place that provides nothing (the settings' example rows) has no pop-up.

import type { InjectionKey, ShallowRef } from "vue";
import type { ResolvedRune } from "./rune-value";

export interface PointedRune {
  /** the name on screen, to put the pop-up beside */
  el: HTMLElement;
  rune: ResolvedRune;
}

export const POINTED_RUNE: InjectionKey<ShallowRef<PointedRune | null>> =
  Symbol("pointed-rune");
