// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Turns the quest engine's state into the plain QuestView the widget displays.
// Origin: own code. Nothing here names an act, a zone or a reward: labels come
// from the data files.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestEngine } from "../engine/engine";
import type { QuestIndex } from "../data/index";
import {
  buildHeader,
  characterOptions,
  shownCharacter,
  versionBanner,
} from "./header";
import { actRows, statusVm, unassignedRows } from "./rows";
import type { BuffActVm, BuffRow, QuestView, ViewInput } from "./types";

function buffActs(
  engine: QuestEngine,
  index: QuestIndex,
  name: string,
): BuffActVm[] {
  return index.data.acts.flatMap((a) => {
    const buffs = index.data.buffs.filter((b) => b.act === a.id);
    if (buffs.length === 0) return [];
    // Each row is one unit: a choice group or a merged points pair counts once.
    const rows = actRows(engine, index, name, buffs);
    const count = (s: BuffRow["status"]) => rows.filter((r) => r.status === s).length;
    const collected = count("collected");
    const unconfirmed = count("unconfirmed");
    const done = collected + unconfirmed;
    return [
      {
        id: a.id,
        name: a.name,
        collected,
        done,
        total: rows.length,
        unconfirmed,
        missed: count("missed"),
        finished: done === rows.length,
        rows,
      },
    ];
  });
}

export function buildView(
  engine: QuestEngine,
  index: QuestIndex,
  input: ViewInput,
): QuestView {
  const name = shownCharacter(engine, input);
  const header = buildHeader(engine, index, name);
  const base = {
    character: name,
    header,
    characters: characterOptions(engine, input),
    banner: versionBanner(engine),
  };
  if (name === null || !engine.characters().has(name)) {
    return {
      ...base,
      character: null,
      status: { missed: [], next: null, after: [], moreInAct: 0, campaignDone: false },
      buffActs: [],
      unassigned: [],
    };
  }

  const acts = buffActs(engine, index, name);
  return {
    ...base,
    status: statusVm(
      acts.flatMap((a) => a.rows),
      index,
    ),
    buffActs: acts,
    unassigned: unassignedRows(engine, index, name),
  };
}
