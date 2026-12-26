// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Whether a reward row names its reward after the price ("1x rune of wisdom").
//
// The name is how a misread is spotted. During play it is text covering the game, so
// "hidden" is the default (owner, 2026-12-15).

export type RewardNames = "hidden" | "shown";

/**
 * Backfill for a widget saved before this setting existed: hidden, whatever the older
 * uncapNameWidth checkbox held (owner). "short" and "full" differed only in a width limit,
 * which boxes that fit their own text do not need.
 */
export function migrateRewardNames(config: {
  rewardNames?: RewardNames;
  uncapNameWidth?: boolean;
}): void {
  if (config.rewardNames === undefined) config.rewardNames = "hidden";
  else if (config.rewardNames !== "hidden") config.rewardNames = "shown";
  delete config.uncapNameWidth;
}
