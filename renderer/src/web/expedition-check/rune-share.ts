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
/** Bold and code marks, which a chat program shows as looks and drops from a copy. */
const MARKS = /`|\*\*/g;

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
    `#RateMyRunes v${VERSION}: ${cut(cleanName(name.replace(MARKS, "")), MAX_NAME)}`,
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
  if (rest.startsWith("//")) return null; // a link: "https://..."
  const items = rest.split(",").map((item) => item.trim());
  // Only a list of single words, or "me: thank you all" would count as a group.
  if (!known && items.some((item) => /\s/.test(item))) return null;
  return { label, group: known?.[1] ?? null, items };
}

const ratesNothing = (items: string[]) =>
  items.every((item) => item === "" || item === "-");

/**
 * The header and the lines after it, as the sender had them: chat programs and hand copying
 * lose line breaks, and break long lines after a comma or a colon.
 */
function restore(header: string, after: string[]): [string, ...string[]] {
  const lines = after
    .flatMap((line) => line.split(LOST_BEFORE_LABEL))
    .flatMap((line) => line.split(LOST_BEFORE_LINK))
    .map((line) => line.trim());

  // Did the header line lose its break, or does the name hold "Great:"? A shared text names
  // each group once, so a label that comes again is part of the name.
  const parts = header.split(LOST_BEFORE_LABEL).map((part) => part.trim());
  const hasLink = parts.slice(1).some((part) => LOST_BEFORE_LINK.test(part));
  const link = lines.findIndex((line) => line.startsWith("//"));
  const later = new Set(
    (hasLink ? [] : lines.slice(0, link === -1 ? undefined : link)).map(
      (line) => groupLine(line)?.group,
    ),
  );
  let start = parts.length;
  for (let i = parts.length - 1; i > 0; i--) {
    const group = groupLine(parts[i])?.group;
    if (!later.has(group)) start = i;
    later.add(group);
  }
  lines.unshift(
    ...parts
      .slice(start)
      .flatMap((part) => part.split(LOST_BEFORE_LINK))
      .map((part) => part.trim()),
  );

  const joined: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    while (
      line.endsWith(",") ||
      (line.endsWith(":") && groupLine(line)?.group)
    ) {
      let j = i + 1;
      while (j < lines.length && lines[j] === "") j++;
      const more = lines[j];
      if (more === undefined || more.startsWith("//") || groupLine(more)?.group)
        break;
      line += ` ${more}`;
      i = j;
    }
    joined.push(line);
  }
  return [parts.slice(0, start).join(" "), ...joined];
}

type Shared =
  | {
      ok: true;
      name: string;
      groups: Map<string, RuneGroup>;
      /** what was typed and not used: runes and groups */
      skipped: string[];
    }
  | { ok: false; error: "not-a-preset" | "newer" | "empty" | "too-long" };

export function parseShare(
  text: string,
  current: string[],
  renamed: Record<string, string>,
): Shared {
  // Before any other work, which is what bounds it.
  if (text.length > SHARE_MAX_TEXT) return { ok: false, error: "too-long" };

  const pasted = text
    .replace(/\p{Cf}/gu, "")
    .replace(MARKS, "")
    .split(/\r\n|\r|\n/)
    // Quote marks, also as a web page hands them over, and then a list's bullet.
    .map((line) =>
      line
        .trim()
        .replace(/^(?:>|&gt;|\s)+/, "")
        .replace(/^[-*•]\s+/, ""),
    );
  const headers = pasted.flatMap((line, i) => (HEADER.test(line) ? [i] : []));
  // The first one that holds a preset: the chat before it may mention the header too.
  let refused: Shared = { ok: false, error: "not-a-preset" };
  for (const [n, at] of headers.entries()) {
    const result = parseOne(
      pasted[at],
      pasted.slice(at + 1, headers[n + 1]),
      current,
      renamed,
    );
    if (result.ok) return result;
    if (n === 0) refused = result;
  }
  return refused;
}

/** One preset: the line that holds its header, and the lines up to the next header. */
function parseOne(
  line: string,
  after: string[],
  current: string[],
  renamed: Record<string, string>,
): Shared {
  const { index, 0: opening, 1: version } = HEADER.exec(line)!;
  if (!/^[1-9]/.test(version)) return { ok: false, error: "not-a-preset" };
  if (version !== VERSION) return { ok: false, error: "newer" };

  // Without the chat before the header.
  const [header, ...lines] = restore(line.slice(index), after);
  const name = cut(cleanName(header.slice(opening.length)), MAX_NAME);

  // A Map and a Set, never plain objects: "__proto__" must stay a word somebody typed.
  const groups = new Map<string, RuneGroup>();
  const skipped = new Set<string>();
  const seen = new Set<string>();
  let read = false;
  /** Chat came after the groups. A group behind it is named, not read. */
  let ended = false;
  for (const line of lines) {
    if (line.startsWith("//")) break;
    if (line === "") continue;
    const parsed = groupLine(line);
    const label = parsed?.label.toLowerCase();
    // A label a second time is chat, such as "Good: luck".
    if (!parsed || seen.has(label!)) {
      ended = read;
      continue;
    }
    if (ended && (!parsed.group || ratesNothing(parsed.items))) continue;
    seen.add(label!);
    if (ended || !parsed.group) {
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
