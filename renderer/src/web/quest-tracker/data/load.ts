// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Loads the five quest-tracker data files and merges them into one `QuestData`.
// Origin: own code; fetch pattern from expedition-check/rune-value.ts.
// Read notes/quest-tracker/SOURCES.md before updating.
//
// No shape checks here: the validator test covers the committed files, and
// nothing calls this until the widget is enabled (Phase 3).

import { compareVersions } from "./version";
import type { QuestData, QuestDataFile, SourceBlock } from "./types";

const FILES: QuestDataFile[] = ["acts", "areas", "buffs", "route", "speakers"];

export function browserFetchJson(f: QuestDataFile): Promise<unknown> {
  return fetch(`${import.meta.env.BASE_URL}data/quest-tracker/${f}.json`).then((resp) => {
    if (!resp.ok) throw new Error(`quest-tracker/${f}.json: HTTP ${resp.status}`);
    return resp.json();
  });
}

export async function loadQuestData(
  fetchJson: (f: QuestDataFile) => Promise<unknown>,
): Promise<QuestData> {
  const loaded = await Promise.all(FILES.map((f) => fetchJson(f)));
  const raw = {} as Record<QuestDataFile, Record<string, unknown>>;
  FILES.forEach((f, i) => {
    raw[f] = loaded[i] as Record<string, unknown>;
  });

  let gameVersion: string | null = null;
  for (const f of FILES) {
    const v = (raw[f]._source as SourceBlock).game_version;
    if (gameVersion === null || compareVersions(v, gameVersion) < 0) gameVersion = v;
  }

  return {
    acts: raw.acts.acts,
    areas: raw.areas.areas,
    buffs: raw.buffs.buffs,
    route: raw.route.route,
    speakers: raw.speakers.speakers,
    gameVersion: gameVersion!,
  } as QuestData;
}
