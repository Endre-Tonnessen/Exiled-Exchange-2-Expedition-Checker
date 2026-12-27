// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// How a row's runes are shown. Shared by the widget and the settings cards, so a card
// cannot drift from what appears in game.
//
// A gilded rune affects the Remnant it is picked on and every later one in the explosion
// chain; a plain rune affects its own Remnant only (owner, from play). So only gilded runes
// get a rating's colour or the danger mark: a plain Oath must not look like the Oath that
// follows you. A row can have several gilded runes; nothing here may assume one.

import type { ResolvedRune, RuneRating } from "./rune-value";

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

// The one rating that can outweigh a price gets a filled background. Colour says how well a
// rune pays; danger is a separate mark (showsDanger), as a dangerous rune can pay well.
const RATING_CLASS: Record<RuneRating, string> = {
  great: "text-green-200 bg-green-800 px-1 rounded",
  good: "text-green-400",
  neutral: "text-gray-200",
  poor: "text-orange-400",
  unrated: "text-gray-200",
};

/** Gold like the game's own frame. */
const GILDED_UNDERLINE = "underline underline-offset-2 decoration-yellow-500";

export function runeClass(rune: ResolvedRune): string {
  return rune.carriesForward
    ? `${RATING_CLASS[rune.rating]} ${GILDED_UNDERLINE}`
    : "text-gray-500";
}

/** Whether to mark the rune as dangerous. Gilded only, like the rating's colour. */
export function showsDanger(rune: ResolvedRune): boolean {
  return rune.dangerous && rune.carriesForward === true;
}

/** Tooltip. Only reachable while the overlay is focused, so nothing may live only here. */
export function runeTitle(rune: ResolvedRune): string {
  const frame = rune.carriesForward
    ? "\nGold frame: affects this Remnant and every later one."
    : rune.carriesForward === null
      ? "\nFrame not read: check the game."
      : "";
  const rating = rune.dangerous ? `${rune.rating}, dangerous` : rune.rating;
  return `${rune.runeId ?? "unidentified rune"} (${rating})${frame}\n${rune.why ?? ""}`.trim();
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
