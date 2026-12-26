// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Text summaries for the dev strip: one line per log event, one line per version's drift.
// Origin: written for this fork (quest tracker Phase 3). Kept out of the Vue file so
// it can be tested without a render.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestLogEvent } from "../log/events";
import type { Drift } from "../engine/drift";

/** `kind` plus the fields that identify the event; `at` is left out, it is the same noise on every line. */
export function describeEvent(ev: QuestLogEvent): string {
  switch (ev.kind) {
    case "area":
      return `area ${ev.code} lv${ev.level}`;
    case "boundary":
      return `boundary ${ev.cause}`;
    case "received":
    case "lost":
      return `${ev.kind} ${ev.name}: ${ev.stat}`;
    case "points":
      return `points ${ev.pool} ${ev.amount}`;
    case "level":
      return `level ${ev.name} ${ev.cls} ${ev.level}`;
    case "party":
      return `party ${ev.name} ${ev.action}`;
    case "version":
      return `version ${ev.version}`;
    case "npc":
      return `npc ${ev.speaker}: ${ev.text}`;
  }
}

export interface DriftLine {
  version: string;
  /** Empty when the version has nothing to report. */
  parts: string[];
}

/** One entry per version; the counts that are zero are left out so a clean log reads as clean. */
export function summariseDrift(drift: Drift): DriftLine[] {
  return Object.entries(drift).map(([version, c]) => {
    const parts: string[] = [];
    const codes = Object.keys(c.unknownCodes);
    if (codes.length) parts.push(`unknown codes: ${codes.join(", ")}`);
    const texts = Object.keys(c.unmatchedTexts);
    if (texts.length) parts.push(`unmatched texts: ${texts.length}`);
    if (c.unattributedPoints)
      parts.push(`unattributed points: ${c.unattributedPoints}`);
    if (c.parserFailures) parts.push(`parser failures: ${c.parserFailures}`);
    return { version, parts };
  });
}
