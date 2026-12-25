// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Pure parser: one Client.txt line to a QuestLogEvent, or null.
// Prefix regex copied from upstream's client-log.ts (not imported: that module pulls in
// Vue state). Patterns per DESIGN.md §5.2, checked against a real log by counts only.
// Read notes/quest-tracker/SOURCES.md before updating.
import type { PointsPool, QuestLogEvent } from "./events";

const LogRegex =
  /^(?<datetime>\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}) (?<millis>\d+) (?<source>[a-f0-9]+) \[\S+ \S+ \S+\] (?<text>.*)$/;

const OPENING = "***** LOG FILE OPENING *****";
const LEADING_DATE = /^(\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2})\b/;

const AREA = /^Generating level (\d+) area "([^"]+)" with seed (\d+)$/;
const REWARD = /^: (.+?) has (received|lost) (.+)\.$/;
const POINTS = /^: You have received (\d+|an?) (.+?) Skill Points?\.$/;
const LEVEL = /^: (.+?) \((.+)\) is now level (\d+)$/;
const PARTY = /^: (.+?) has (joined|left) the area\.$/;
// Anchored to the line start (past bracketed tags such as [HTTP2]) so a whisper that
// quotes the phrase cannot pass as a version line.
// Real lines have a space after "PoE" (measured: all 356 launches); an earlier
// `PoE\S*` matched the fixture but none of the real lines.
const VERSION = /^(?:\[[^\]]*\] )*User agent: PoE \S*\/tags\/(\S+)/;
const SPEAKER = /^([^:#$%@&][^:]*): (.+)$/;

/** `[A|B]` becomes `B`, `[A]` becomes `A`. */
export function stripMarkup(stat: string): string {
  return stat.replace(/\[([^\]|]*)\|([^\]]*)\]/g, "$2").replace(/\[([^\]]*)\]/g, "$1");
}

function poolOf(name: string): PointsPool {
  if (name === "Passive") return "passive";
  if (name === "Weapon Set Passive") return "weapon-set";
  return "other";
}

export function parseLine(
  rawLine: string,
  speakers?: ReadonlySet<string>,
): QuestLogEvent | null {
  const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
  const m = LogRegex.exec(line);

  if (!m) {
    if (!line.includes(OPENING)) return null;
    return {
      at: LEADING_DATE.exec(line)?.[1] ?? null,
      kind: "boundary",
      cause: "launch",
    };
  }

  const at = m.groups!.datetime;
  const text = m.groups!.text;
  let r: RegExpExecArray | null;

  if ((r = AREA.exec(text))) {
    return {
      at,
      kind: "area",
      code: r[2],
      level: Number(r[1]),
      seed: Number(r[3]),
    };
  }
  if (text.startsWith("Async connecting to ")) {
    return { at, kind: "boundary", cause: "connect" };
  }
  if ((r = POINTS.exec(text))) {
    const amount = /^\d+$/.test(r[1]) ? Number(r[1]) : 1;
    return { at, kind: "points", pool: poolOf(r[2]), amount };
  }
  if ((r = REWARD.exec(text))) {
    return {
      at,
      kind: r[2] === "received" ? "received" : "lost",
      name: r[1],
      stat: stripMarkup(r[3]),
    };
  }
  if ((r = LEVEL.exec(text))) {
    return {
      at,
      kind: "level",
      name: r[1],
      cls: r[2],
      level: Number(r[3]),
    };
  }
  if ((r = PARTY.exec(text))) {
    return { at, kind: "party", name: r[1], action: r[2] as "joined" | "left" };
  }
  if ((r = VERSION.exec(text))) {
    return { at, kind: "version", version: r[1] };
  }
  if (speakers && (r = SPEAKER.exec(text)) && speakers.has(r[1])) {
    return { at, kind: "npc", speaker: r[1], text: r[2] };
  }
  return null;
}
