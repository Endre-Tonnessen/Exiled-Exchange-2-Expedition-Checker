// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Typed quest-tracker events, one per kind of Client.txt line the tracker cares about.
// Shapes follow DESIGN.md §5.2, measured on a real log (DESIGN.md §15).
// Read notes/quest-tracker/SOURCES.md before updating.

export type PointsPool = "passive" | "weapon-set" | "other";

/** `at` is the `YYYY/MM/DD hh:mm:ss` of the line, or null when the line has none. */
export type QuestLogEvent = { at: string | null } & (
  | { kind: "area"; code: string; level: number; seed: number }
  | { kind: "boundary"; cause: "connect" | "launch" }
  | { kind: "received"; name: string; stat: string }
  | { kind: "lost"; name: string; stat: string }
  | { kind: "points"; pool: PointsPool; amount: number }
  | { kind: "level"; name: string; cls: string; level: number }
  | { kind: "party"; name: string; action: "joined" | "left" }
  | { kind: "version"; version: string }
  | { kind: "npc"; speaker: string; text: string }
);
