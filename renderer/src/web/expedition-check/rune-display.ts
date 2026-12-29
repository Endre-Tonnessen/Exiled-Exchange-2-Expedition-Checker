// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// How a row's runes are shown. Shared by the widget and the settings cards, so a card
// cannot drift from what appears in game.
//
// A gilded rune affects the Remnant it is picked on and every later one in the explosion
// chain; a plain rune affects its own Remnant only (owner, from play). So only gilded runes
// get their group's colour or the danger mark: a plain Oath must not look like the Oath that
// follows you. A row can have several gilded runes; nothing here may assume one.

import { isDanger, type RuneGroup } from "./rune-groups";
import type { RuneInfo } from "./rune-info";
import type { ResolvedRune } from "./rune-value";

/** "gilded": only the runes that stay. "all": every rune, in the order the game shows them. */
export type RuneDisplayMode = "gilded" | "all";

/**
 * "summary" and "caged" were one- and two-line forms of the same thing, and two lines are
 * taller than the space between the game's rows, so each box hid the one above (FINDINGS
 * R62). Both become "gilded".
 */
export function migrateRuneDisplay(config: { runeDisplay?: RuneDisplayMode }): void {
  if (config.runeDisplay !== "all") config.runeDisplay = "gilded";
}

export function runesToShow(runes: ResolvedRune[], mode: RuneDisplayMode): ResolvedRune[] {
  return mode === "all" ? runes : runes.filter((r) => r.carriesForward);
}

/**
 * Whether a row must say that its gilding is unknown: without it, "not read" looks like
 * "nothing gilded". A row without runes counts only when it has a price, as its text then
 * is a reward that fits several recipes; stray text has neither.
 */
export function gildingUnread(runes: ResolvedRune[], priced: boolean): boolean {
  return runes.length === 0 ? priced : runes.some((r) => r.carriesForward === null);
}

// The two groups that can outweigh a price are filled: green to take it, red to leave it.
// Risky pays well, so it has Good's colour and the warning goes around it.
const GROUP_CLASS: Record<RuneGroup, string> = {
  great: "text-green-200 bg-green-800 px-1 rounded",
  good: "text-green-400",
  risky: "text-green-400",
  poor: "text-orange-400",
  avoid: "text-white",
  neutral: "text-gray-200",
};

const DANGER_FRAME: Partial<Record<RuneGroup, string>> = {
  risky: "rounded border border-red-600 px-1",
  avoid: "rounded border border-red-400 bg-red-800 px-1",
};

/** Gold like the game's own frame. */
const GILDED_UNDERLINE = "underline underline-offset-2 decoration-yellow-500";

export function runeClass(rune: ResolvedRune): string {
  return rune.carriesForward
    ? `${GROUP_CLASS[rune.group]} ${GILDED_UNDERLINE}`
    : "text-gray-500";
}

/** The box around the name and its "!". Gilded only, like the group's colour. */
export function runeFrame(rune: ResolvedRune): string {
  return (rune.carriesForward && DANGER_FRAME[rune.group]) || "";
}

/** Whether to mark the rune with "!". Gilded only. */
export function showsDanger(rune: ResolvedRune): boolean {
  return isDanger(rune.group) && rune.carriesForward === true;
}

/**
 * Tooltip: what the rune does. Only reachable while the overlay is focused, so nothing may
 * live only here. `info` is missing while the texts load and when they failed to.
 */
export function runeTitle(
  rune: ResolvedRune,
  info?: Pick<RuneInfo, "normal" | "power">,
): string {
  const effect = info ? `\n${info.normal}\nWith Power: ${info.power}` : "";
  const frame = rune.carriesForward
    ? "\n\nGold frame: affects this Remnant and every later one."
    : rune.carriesForward === null
      ? "\n\nFrame not read: check the game."
      : "";
  return `${rune.runeId ?? "unidentified rune"} (${rune.group})${effect}${frame}`;
}

/** One row as ExpeditionRow.vue renders it. Lives here rather than in that
 * component because `<script setup>` cannot export types. */
export interface ExpeditionRowData {
  quantity: number;
  displayName: string;
  priceText: string;
  runes: ResolvedRune[];
  /** shows "runes ?", see gildingUnread */
  runesUnread?: boolean;
}
