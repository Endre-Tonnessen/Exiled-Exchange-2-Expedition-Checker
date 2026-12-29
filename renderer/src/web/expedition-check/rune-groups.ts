// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The groups a rune can be rated in. One group per rune says both how well it pays and
// whether it is dangerous for this character (owner, 2026-12-29).

/** In the order the settings show them. */
export const RUNE_GROUPS = [
  "great",
  "good",
  "risky",
  "poor",
  "avoid",
  "neutral",
] as const;

export type RuneGroup = (typeof RUNE_GROUPS)[number];

/** Old name to new, for a group we rename: presets keep the old name in the settings file. */
const RENAMED_GROUPS: Record<string, RuneGroup> = {};

/** The group a stored value means, or null for one this version doesn't know. */
export function toGroup(
  value: unknown,
  renamed: Record<string, RuneGroup> = RENAMED_GROUPS,
): RuneGroup | null {
  const known = RUNE_GROUPS.find((group) => group === value);
  if (known) return known;
  return Object.entries(renamed).find(([old]) => old === value)?.[1] ?? null;
}

/** Marked with "!": it can kill you, or ruin the run for this character. */
export function isDanger(group: RuneGroup): boolean {
  return group === "risky" || group === "avoid";
}
