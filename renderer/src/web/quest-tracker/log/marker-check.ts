// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Classifies a log line that parseLine rejected: a real parser failure, chat that
// quotes a marker phrase, or noise. Moved from the local real-log test (DESIGN §9, §13).
// Origin: own code. Read notes/quest-tracker/SOURCES.md before updating.

import { QUEST_LOG_MARKERS } from "@ipc/quest-log";

// Same prefix as parse-line.ts; only used to find the text after it.
const PREFIX =
  /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2} \d+ [a-f0-9]+ \[\S+ \S+ \S+\] (.*)$/;

// Kinds whose real lines always start with ": " after the prefix; anything else
// carrying their phrase is chat quoting it.
const SYSTEM_MARKERS = new Set([
  "has received",
  "has lost",
  "Skill Point",
  "is now level",
  "has joined the area",
  "has left the area",
]);

/** The marker phrase a line carries, or null. */
export function markerOf(line: string): string | null {
  return QUEST_LOG_MARKERS.find((m) => line.includes(m)) ?? null;
}

/** The text after the log prefix (the whole line when there is no prefix). */
export function textAfterPrefix(line: string): string {
  return PREFIX.exec(line)?.[1] ?? line;
}

export function classifyUnparsed(line: string): "failure" | "chat" | "noise" {
  const marker = markerOf(line);
  if (marker === null) return "noise";
  const text = textAfterPrefix(line);
  if (
    /^[#$%@&]/.test(text) ||
    (SYSTEM_MARKERS.has(marker) && !text.startsWith(": "))
  )
    return "chat";
  return "failure";
}
