// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// What each rune is and does, for the Rune ratings tab and the names' tooltips: our wording
// (rune-texts.json) and the symbol. Not runes.json, the game's own text: it would add nothing the tab shows, and a data
// test keeps the rune ids of the two files equal.

import { shallowRef, type ShallowRef } from "vue";
import { fetchJson } from "./rune-value";

export interface RuneInfo {
  id: string;
  normal: string;
  power: string;
  colour: "gold" | "purple" | "blue" | null;
  /** null for a rune without a symbol of its own, which is one without a colour (Bait) */
  image: string | null;
}

interface RuneTextsFile {
  runes: Record<string, Pick<RuneInfo, "normal" | "power" | "colour">>;
}

let infoPromise: Promise<RuneInfo[]> | null = null;

/** Alphabetical. Fetched once; none when the file failed to load. */
export function loadRuneInfo(): Promise<RuneInfo[]> {
  infoPromise ??= fetchJson<RuneTextsFile>(
    "data/expedition/rune-texts.json",
    { runes: {} },
    "rune-texts.json",
  ).then((file) =>
    Object.entries(file.runes)
      .map(([id, { normal, power, colour }]) => ({
        id,
        normal,
        power,
        colour,
        image: colour
          ? `${import.meta.env.BASE_URL}images/expedition/runes/${id}.webp`
          : null,
      }))
      .sort((a, b) => (a.id < b.id ? -1 : 1)),
  );
  return infoPromise;
}

const infoById = shallowRef<ReadonlyMap<string, RuneInfo>>(new Map());

/** By rune id; empty until the file has answered. */
export function useRuneInfo(): Readonly<
  ShallowRef<ReadonlyMap<string, RuneInfo>>
> {
  if (infoById.value.size === 0)
    loadRuneInfo().then((runes) => {
      // Many names ask at once; the first answer is enough. None at all: it failed to load.
      if (infoById.value.size === 0 && runes.length > 0)
        infoById.value = new Map(runes.map((rune) => [rune.id, rune]));
    });
  return infoById;
}
