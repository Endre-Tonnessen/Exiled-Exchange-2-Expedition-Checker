// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// #RateMyRunes v1: a rune preset as text, to paste into a chat and back. Pure: no page, no
// storage, no clipboard.
//
//   #RateMyRunes v1: Storm sorcerer
//   Great: opulent, power
//   Good: -
//   ...
//
// What is read is whatever somebody pasted: it never throws, and no pattern here nests a
// repeat, so none can run away on a long line.

import type { RuneGroup } from "./rune-groups";
import { MAX_NAME, cleanName } from "./rune-presets";
import type { RuneVerdicts } from "./rune-value";

export const SHARE_MAX_TEXT = 4000;
const VERSION = "1";
const LINK =
  "// Made with https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker";
/** The labels belong to the format, not to the app: renaming a group there must not change
 * what v1 says. Neutral has none, as it is what a rune not listed is. */
const LABELS: ReadonlyArray<readonly [string, RuneGroup]> = [
  ["Great", "great"],
  ["Good", "good"],
  ["Risky", "risky"],
  ["Poor", "poor"],
  ["Avoid", "avoid"],
];
/** An id that could hold a comma or a line break would add runes or lines to the text. */
const WRITABLE_ID = /^[a-z][a-z0-9_-]{0,29}$/;
const MAX_SKIPPED = 30;

const HEADER = /#RateMyRunes\s+v([\d.]{1,12})\s*:/i;
const GROUP_LINE = /^(\p{L}+)\s*:(.*)$/u;
// One space, not a run of them: `\s+` before a lookahead tries every space of a long run again.
const LOST_BEFORE_LABEL = /\s(?=(?:Great|Good|Risky|Poor|Avoid):)/i;
const LOST_BEFORE_LINK = /\s(?=\/\/)/;

const cut = (text: string, length: number) =>
  [...text].slice(0, length).join("").trim();

export function formatShare(name: string, verdicts: RuneVerdicts): string {
  const line = ([label, group]: (typeof LABELS)[number]) => {
    const ids = [...verdicts]
      .filter(([id, v]) => v.group === group && WRITABLE_ID.test(id))
      .map(([id]) => id)
      .sort();
    return `${label}: ${ids.join(", ") || "-"}`;
  };
  return [
    `#RateMyRunes v${VERSION}: ${cut(cleanName(name), MAX_NAME)}`,
    ...LABELS.map(line),
    LINK,
  ].join("\n");
}

function groupLine(line: string) {
  const match = GROUP_LINE.exec(line);
  if (!match) return null;
  const [, label, rest] = match;
  const known = LABELS.find(
    ([name]) => name.toLowerCase() === label.toLowerCase(),
  );
  const items = rest.split(",").map((item) => item.trim());
  // Only a list of single words, or "me: thank you all" would count as a group.
  if (!known && items.some((item) => /\s/.test(item))) return null;
  return { label, group: known?.[1] ?? null, items };
}

/**
 * The header and the lines after it, as the sender had them: chat programs and hand copying
 * lose line breaks, and break long lines after a comma.
 */
function restore(header: string, after: string[]): string[] {
  const split = (line: string) =>
    line
      .split(LOST_BEFORE_LABEL)
      .flatMap((part) => part.split(LOST_BEFORE_LINK))
      .map((part) => part.trim());

  // A name may hold "Great:", so the header line is split only when no group line follows it.
  const next = after.find((line) => line !== "");
  const head =
    next !== undefined && groupLine(next)
      ? [header]
      : header.split(LOST_BEFORE_LABEL).map((part) => part.trim());

  const lines = [...head.slice(1).flatMap(split), ...after.flatMap(split)];
  const joined: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    while (line.endsWith(",")) {
      let j = i + 1;
      while (j < lines.length && lines[j] === "") j++;
      const more = lines[j];
      if (
        more === undefined ||
        more.startsWith("//") ||
        HEADER.test(more) ||
        groupLine(more)?.group
      )
        break;
      line += ` ${more}`;
      i = j;
    }
    joined.push(line);
  }
  return [head[0], ...joined];
}

export function parseShare(
  text: string,
  current: string[],
  renamed: Record<string, string>,
):
  | {
      ok: true;
      name: string;
      groups: Map<string, RuneGroup>;
      skipped: string[];
    }
  | { ok: false; error: "not-a-preset" | "newer" | "empty" | "too-long" } {
  // Before any other work, which is what bounds it.
  if (text.length > SHARE_MAX_TEXT) return { ok: false, error: "too-long" };

  const pasted = text
    .replace(/\p{Cf}/gu, "")
    .replace(/`|\*\*/g, "")
    .split(/\r\n|\r|\n/)
    // Quote marks, also as a web page hands them over.
    .map((line) => line.trim().replace(/^(?:>|&gt;|\s)+/, ""));
  const at = pasted.findIndex((line) => HEADER.test(line));
  if (at === -1) return { ok: false, error: "not-a-preset" };
  const version = HEADER.exec(pasted[at])![1];
  if (!/^[1-9]/.test(version)) return { ok: false, error: "not-a-preset" };
  if (version !== VERSION) return { ok: false, error: "newer" };

  const [header, ...lines] = restore(pasted[at], pasted.slice(at + 1));
  const match = HEADER.exec(header)!;
  const name = cut(
    cleanName(header.slice(match.index + match[0].length)),
    MAX_NAME,
  );

  // A Map and a Set, never plain objects: "__proto__" must stay a word somebody typed.
  const groups = new Map<string, RuneGroup>();
  const skipped = new Set<string>();
  const seen = new Set<string>();
  let read = false;
  for (const line of lines) {
    if (line.startsWith("//") || HEADER.test(line)) break; // one preset per paste
    if (line === "") continue;
    const parsed = groupLine(line);
    const label = parsed?.label.toLowerCase();
    // A label a second time is chat, such as "Good: luck".
    if (!parsed || seen.has(label!)) {
      if (read) break;
      continue;
    }
    seen.add(label!);
    if (!parsed.group) {
      skipped.add(cut(parsed.label, MAX_SKIPPED));
      continue;
    }
    read = true;
    for (const typed of parsed.items) {
      if (typed === "" || typed === "-") continue;
      const lower = typed.toLowerCase();
      const id =
        Object.entries(renamed).find(([old]) => old === lower)?.[1] ?? lower;
      if (current.includes(id) && !groups.has(id)) groups.set(id, parsed.group);
      else skipped.add(cut(typed, MAX_SKIPPED));
    }
  }
  if (!read) return { ok: false, error: "empty" };
  return {
    ok: true,
    name: name || "Imported preset",
    groups,
    skipped: [...skipped],
  };
}
