// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The player's rune presets, as stored in the app's config (Config.runePresets).
//
// A preset lists every rune it rates, and a rune not listed is Neutral. It never falls back
// to the shipped Default: we change Default over time, and that must not change a preset
// somebody already made, or an export of it (owner, 2026-12-29).
//
// The stored value may come from a hand-edited file or another version of the app, so it is
// `unknown` everywhere here. Reading never throws and ignores what it can't use. Editing
// returns a new value and keeps the presets, runes, groups and fields it can't use, so going back
// to an older version and forward again loses nothing. Only a part of the wrong type altogether
// (a text where the list of presets should be) is replaced, and only by an edit the player
// makes. An edit that can't be done returns the very value it was given.

import { toGroup, type RuneGroup } from "./rune-groups";
import type { RuneRatingsFile, RuneVerdicts } from "./rune-value";

const VERSION = 1;
export const MAX_NAME = 40;
const FIRST_PRESET = "My preset";

export interface StoredPreset {
  name: string;
  /** rune id to group */
  ratings: Record<string, string>;
}

export interface RunePresets {
  /** Ours alone: Config.configVersion is upstream's counter. */
  version: 1;
  /** a preset's name; null is Default, which is not stored */
  active: string | null;
  presets: StoredPreset[];
  /** the runes the player has seen, for the "new" tag */
  knownRunes?: string[];
}

type Dict = Record<string, unknown>;

const isDict = (value: unknown): value is Dict =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Never `ratings[id]`: the ids come from a file, and "__proto__" must stay a name.
const entriesOf = (value: unknown): Array<[string, unknown]> =>
  isDict(value) ? Object.entries(value) : [];

export function cleanName(name: string): string {
  return name
    .replace(/\s+/g, " ")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim();
}

/** By code points, so that an emoji is never cut in half. */
export const cut = (text: string, length: number) =>
  [...text].slice(0, length).join("").trim();
const sameName = (a: string, b: string) =>
  cleanName(a).toLowerCase() === cleanName(b).toLowerCase();

interface View {
  locked: boolean;
  /** the usable presets, each with its place in the stored list */
  usable: Array<{ index: number; name: string; ratings: unknown }>;
  active: { index: number; name: string; ratings: unknown } | null;
}

function view(raw: unknown): View {
  // A newer app's shape: showing Default and refusing edits beats mixing ours into it.
  if (isDict(raw) && typeof raw.version === "number" && raw.version > VERSION)
    return { locked: true, usable: [], active: null };

  const usable: View["usable"] = [];
  const list = isDict(raw) && Array.isArray(raw.presets) ? raw.presets : [];
  list.forEach((preset: unknown, index) => {
    if (!isDict(preset) || typeof preset.name !== "string") return;
    const { name, ratings } = preset;
    if (!cleanName(name) || usable.some((p) => sameName(p.name, name))) return;
    usable.push({ index, name, ratings });
  });
  const wanted = isDict(raw) ? raw.active : null;
  const active =
    typeof wanted === "string"
      ? usable.find((p) => sameName(p.name, wanted))
      : undefined;
  return { locked: false, usable, active: active ?? null };
}

/** The stored value with `change` applied; every field we don't know stays. */
function edited(
  raw: unknown,
  change: (list: StoredPreset[]) => Partial<RunePresets>,
): RunePresets {
  const base = isDict(raw) ? raw : {};
  const list = Array.isArray(base.presets)
    ? (base.presets as StoredPreset[])
    : [];
  return {
    ...base,
    active: view(raw).active?.name ?? null,
    presets: list,
    ...change(list),
    version: VERSION,
  };
}

/** What an edit gives: undefined when nothing is stored and nothing was changed. */
type Edited = RunePresets | undefined;

const unchanged = (raw: unknown) => raw as Edited;

/** An id as the game has it now. */
export function currentId(
  id: string,
  { renamed }: Pick<RuneRatingsFile, "renamed">,
): string {
  return Object.entries(renamed ?? {}).find(([old]) => old === id)?.[1] ?? id;
}

function defaultRatings(file: RuneRatingsFile): Record<string, string> {
  return Object.fromEntries(
    [...defaultVerdicts(file)]
      .filter(([, { group }]) => group !== "neutral")
      .map(([id, { group }]) => [id, group]),
  );
}

function defaultVerdicts(file: RuneRatingsFile): RuneVerdicts {
  const verdicts = new Map<string, { group: RuneGroup; why: string | null }>();
  for (const { id, group, why } of file.runes) {
    if (!verdicts.has(id))
      verdicts.set(id, {
        group: toGroup(group) ?? "neutral",
        why: why ?? null,
      });
  }
  return verdicts;
}

/** What each rune is worth with the selected preset. A rune that isn't in the map is Neutral. */
export function resolvePreset(
  raw: unknown,
  file: RuneRatingsFile,
): RuneVerdicts {
  const defaults = defaultVerdicts(file);
  const { active } = view(raw);
  if (!active) return defaults;

  const groups = new Map<string, RuneGroup>();
  const entries = entriesOf(active.ratings);
  const isOld = ([id]: [string, unknown]) => currentId(id, file) !== id;
  // Old ids first, so a choice made under the current id wins.
  for (const [id, value] of [
    ...entries.filter(isOld),
    ...entries.filter((e) => !isOld(e)),
  ]) {
    const group = toGroup(value);
    if (group) groups.set(currentId(id, file), group);
  }
  // Neutral isn't stored, but we may have a reason for it.
  for (const [id, { group }] of defaults) {
    if (group === "neutral" && !groups.has(id)) groups.set(id, group);
  }
  return new Map(
    [...groups].map(([id, group]) => {
      const ours = defaults.get(id);
      // Our reason is for our group; beside another choice it would argue with the player.
      return [id, { group, why: ours?.group === group ? ours.why : null }];
    }),
  );
}

export function readPresets(raw: unknown): {
  locked: boolean;
  /** null: Default */
  active: string | null;
  names: string[];
} {
  const { locked, usable, active } = view(raw);
  return {
    locked,
    active: active?.name ?? null,
    names: usable.map((p) => p.name),
  };
}

export function differsFromDefault(
  raw: unknown,
  runeId: string,
  file: RuneRatingsFile,
): boolean {
  const group = (verdicts: RuneVerdicts) =>
    verdicts.get(runeId)?.group ?? "neutral";
  return group(resolvePreset(raw, file)) !== group(defaultVerdicts(file));
}

/** `renaming`: the preset that is being renamed, whose own name isn't taken. */
export function nameProblem(
  raw: unknown,
  name: string,
  renaming?: string,
): "empty" | "taken" | "too-long" | null {
  const clean = cleanName(name);
  if (!clean) return "empty";
  if ([...clean].length > MAX_NAME) return "too-long";
  const others = readPresets(raw).names.filter(
    (n) => renaming === undefined || !sameName(n, renaming),
  );
  return ["Default", ...others].some((n) => sameName(n, clean))
    ? "taken"
    : null;
}

/** `wanted`, or with a number behind it when that name is taken. */
export function freeName(raw: unknown, wanted: string): string {
  const base = cut(cleanName(wanted), MAX_NAME) || FIRST_PRESET;
  let name = base;
  for (let n = 2; nameProblem(raw, name); n++) {
    const number = ` (${n})`;
    name = cut(base, MAX_NAME - number.length) + number;
  }
  return name;
}

export function selectPreset(raw: unknown, name: string | null): Edited {
  const { locked, usable } = view(raw);
  if (locked || (name !== null && !usable.some((p) => p.name === name)))
    return unchanged(raw);
  return edited(raw, () => ({ active: name }));
}

/** A copy of the selected preset, or of Default, under a new name; it becomes the selected one. */
export function createPreset(
  raw: unknown,
  name: string,
  file: RuneRatingsFile,
): Edited {
  const { locked, active } = view(raw);
  if (locked || nameProblem(raw, name)) return unchanged(raw);
  // Default hasn't loaded: the copy would be empty.
  if (!active && file.runes.length === 0) return unchanged(raw);
  const clean = cleanName(name);
  return edited(raw, (list) => ({
    active: clean,
    presets: [
      ...list,
      active
        ? { ...list[active.index], name: clean }
        : { name: clean, ratings: defaultRatings(file) },
    ],
  }));
}

/** Replaces the selected preset, in its place in the list. */
function withActive(
  raw: unknown,
  change: (preset: StoredPreset) => StoredPreset,
): Edited {
  const { active } = view(raw);
  if (!active) return unchanged(raw);
  return edited(raw, (list) => ({
    presets: list.map((preset, i) =>
      i === active.index ? change(preset) : preset,
    ),
  }));
}

export function renamePreset(raw: unknown, name: string): Edited {
  const { active } = view(raw);
  if (!active || nameProblem(raw, name, active.name)) return unchanged(raw);
  const clean = cleanName(name);
  const renamed = withActive(raw, (preset) => ({ ...preset, name: clean }));
  return renamed && { ...renamed, active: clean };
}

export function deletePreset(raw: unknown): Edited {
  const { active } = view(raw);
  if (!active) return unchanged(raw);
  return edited(raw, (list) => ({
    active: null,
    presets: list.filter((_, i) => i !== active.index),
  }));
}

/** Makes the selected preset a copy of today's Default. */
export function resetPreset(raw: unknown, file: RuneRatingsFile): Edited {
  if (file.runes.length === 0) return unchanged(raw);
  return withActive(raw, (preset) => ({
    ...preset,
    ratings: defaultRatings(file),
  }));
}

/** Puts a rune in a group. Default can't be changed, so there it first makes "My preset". */
export function moveRune(
  raw: unknown,
  runeId: string,
  group: RuneGroup,
  file: RuneRatingsFile,
): Edited {
  // A file that failed to load has no renames either, so an old id would go unnoticed.
  if (view(raw).locked || file.runes.length === 0) return unchanged(raw);
  if ((resolvePreset(raw, file).get(runeId)?.group ?? "neutral") === group)
    return unchanged(raw);
  const own = view(raw).active
    ? raw
    : createPreset(raw, freeName(raw, FIRST_PRESET), file);
  return withActive(own, (preset) => ({
    ...preset,
    ratings: Object.fromEntries([
      // Entries under this rune's old ids go too: left behind, the old choice would come back
      // when the rune is moved to Neutral.
      ...entriesOf(preset.ratings).filter(
        ([id]) => currentId(id, file) !== runeId,
      ),
      ...(group === "neutral" ? [] : [[runeId, group]]),
    ]),
  }));
}

/**
 * Whether two stored values hold the same presets with the same one selected. The runes seen
 * don't count: opening the tab writes them, and the player changed nothing.
 */
export function samePresets(a: unknown, b: unknown): boolean {
  // As text, since the ids and groups in a hand-edited file can be anything.
  const content = (raw: unknown) => {
    const { usable, active } = view(raw);
    return JSON.stringify({
      active: active?.name ?? null,
      presets: usable.map(({ name, ratings }) => ({
        name,
        // A rune left out is Neutral, so naming it as Neutral says the same.
        ratings: entriesOf(ratings)
          .filter(([, group]) => group !== "neutral")
          .sort(([x], [y]) => (x < y ? -1 : 1)),
      })),
    });
  };
  return content(a) === content(b);
}

/** Adds a shared preset under a free name and selects it. */
export function addImported(
  raw: unknown,
  name: string,
  groups: ReadonlyMap<string, RuneGroup>,
): Edited {
  if (view(raw).locked) return unchanged(raw);
  const free = freeName(raw, name);
  const ratings = Object.fromEntries(
    [...groups].filter(([, group]) => group !== "neutral"),
  );
  return edited(raw, (list) => ({
    active: free,
    presets: [...list, { name: free, ratings }],
  }));
}

/** The runes the player has seen, or null when there is no usable list yet. */
function knownRunes(raw: unknown): string[] | null {
  const list = isDict(raw) ? raw.knownRunes : null;
  return Array.isArray(list) &&
    list.length > 0 &&
    list.every((id) => typeof id === "string")
    ? (list as string[])
    : null;
}

/** Runes to tag "new". Without a list there are none, or everyone would start with all 34. */
export function newRunes(
  raw: unknown,
  current: string[],
  file: RuneRatingsFile,
): string[] {
  const known = knownRunes(raw)?.map((id) => currentId(id, file));
  if (!known || view(raw).locked) return [];
  return current.filter((id) => !known.includes(id));
}

/**
 * Starts the list when there is none; `seen` adds one rune, whose tag then goes. It runs when the
 * tab opens, which is no edit of the player's, so it leaves a damaged value alone.
 */
export function markKnown(
  raw: unknown,
  current: string[],
  seen?: string,
): Edited {
  // No current runes means that they failed to load, not that there are none.
  if (view(raw).locked || current.length === 0) return unchanged(raw);
  const damaged = isDict(raw)
    ? raw.presets !== undefined && !Array.isArray(raw.presets)
    : raw !== undefined && raw !== null;
  if (damaged) return unchanged(raw);
  const known = knownRunes(raw);
  if (!known) return edited(raw, () => ({ knownRunes: current }));
  if (seen === undefined || known.includes(seen)) return unchanged(raw);
  return edited(raw, () => ({ knownRunes: [...known, seen] }));
}
