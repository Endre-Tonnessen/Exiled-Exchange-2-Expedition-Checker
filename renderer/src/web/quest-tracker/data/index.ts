// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Lookup tables over `QuestData`, built once so the engine never scans arrays.
// Origin: own code (DESIGN.md §7).
// Read notes/quest-tracker/SOURCES.md before updating.

import type { BuffDef, QuestData, StandIn } from "./types";

export interface RouteEdge {
  index: number;
  zoneId: string;
  area: string;
  act: string;
}

export interface QuestIndex {
  data: QuestData;
  actOrder: Map<string, number>; // position in acts.json
  areaAct(code: string): string | null; // null when not in areas.json
  isTown(code: string): boolean;
  edges: RouteEdge[]; // route zones flattened in act order
  firstArea: string | null; // edges[0].area
  buffsByText: Map<string, BuffDef[]>;
  pointBuffs: BuffDef[];
  speakers: ReadonlySet<string>;
  standInsBySpeaker: Map<string, { buff: BuffDef; standIn: StandIn }[]>;
}

export function indexQuestData(d: QuestData): QuestIndex {
  const actOrder = new Map(d.acts.map((a, i) => [a.id, i]));

  const edges: RouteEdge[] = [];
  const routes = [...d.route].sort(
    (a, b) => (actOrder.get(a.act) ?? 0) - (actOrder.get(b.act) ?? 0),
  );
  for (const r of routes) {
    for (const z of r.zones) {
      edges.push({ index: edges.length, zoneId: z.id, area: z.area, act: r.act });
    }
  }

  const buffsByText = new Map<string, BuffDef[]>();
  const pointBuffs: BuffDef[] = [];
  const standInsBySpeaker = new Map<string, { buff: BuffDef; standIn: StandIn }[]>();
  for (const b of d.buffs) {
    if (b.points) pointBuffs.push(b);
    for (const standIn of b.standIns ?? []) {
      const list = standInsBySpeaker.get(standIn.speaker);
      if (list) list.push({ buff: b, standIn });
      else standInsBySpeaker.set(standIn.speaker, [{ buff: b, standIn }]);
    }
    for (const t of b.texts ?? []) {
      const list = buffsByText.get(t.text);
      if (list) list.push(b);
      else buffsByText.set(t.text, [b]);
    }
  }

  return {
    data: d,
    actOrder,
    areaAct: (code) => d.areas[code]?.act ?? null,
    isTown: (code) => d.areas[code]?.town === true,
    edges,
    firstArea: edges[0]?.area ?? null,
    buffsByText,
    pointBuffs,
    speakers: new Set(d.speakers),
    standInsBySpeaker,
  };
}
