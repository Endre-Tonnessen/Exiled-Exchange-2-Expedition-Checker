// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Buff totals per act and overall, and the log-vs-data version check (DESIGN §7, §13).
// Origin: own code. Nothing here names an act, a zone or a reward.
// Read notes/quest-tracker/SOURCES.md before updating.

import type { ActDef, BuffDef } from "../data/types";
import type { QuestIndex } from "../data/index";
import { compareVersions } from "../data/version";
import type { BuffStatus } from "./buffs";

export interface Total {
  collected: number;
  unconfirmed: number; // visited, no proof; never added into collected (DESIGN_1_0 §5.1)
  soFar: number;
  campaign: number;
}
export type Totals = Record<string, Record<string, Total>>;

function appliesTo(act: ActDef, version: string | null): boolean {
  if (version === null || !act.versions) return true;
  const { from, until } = act.versions;
  if (from !== undefined && compareVersions(version, from) < 0) return false;
  if (until !== undefined && compareVersions(version, until) >= 0) return false;
  return true;
}

/**
 * `all` is the sum of the act rows. A choice group counts once: by its pick, else by
 * an option ticked by hand, else by its first option. A group a stand-in proved with
 * no pick named adds to no kind's collected, since the kind is the pick's
 * (pickUnknownTotals counts it). Unconfirmed is its own sum, apart from collected.
 */
export function computeTotals(
  index: QuestIndex,
  statusOf: (buffId: string) => BuffStatus,
  pickOf: (group: string) => string | null,
  pickUnknownOf: (group: string) => boolean,
  currentAct: string | null,
  latestVersion: string | null,
): Totals {
  const kinds = [...new Set(index.data.buffs.map((b) => b.kind))];
  const empty = (): Record<string, Total> =>
    Object.fromEntries(
      kinds.map((k) => [k, { collected: 0, unconfirmed: 0, soFar: 0, campaign: 0 }]),
    );
  const out: Totals = { all: empty() };
  for (const a of index.data.acts) out[a.id] = empty();

  const curOrder = currentAct === null ? undefined : index.actOrder.get(currentAct);
  const groups = new Map<string, BuffDef[]>();
  const counted: BuffDef[] = [];
  for (const b of index.data.buffs) {
    if (!b.choiceGroup) counted.push(b);
    else groups.set(b.choiceGroup, [...(groups.get(b.choiceGroup) ?? []), b]);
  }

  const rows: { buff: BuffDef; counts: boolean; unsure: boolean }[] =
    counted.map((b) => {
      const st = statusOf(b.id);
      return { buff: b, counts: st === "collected", unsure: st === "unconfirmed" };
    });
  for (const [group, options] of groups) {
    const pick = pickOf(group);
    const picked = options.find((o) => o.id === pick);
    const judged = picked ? [picked] : pick === null ? options : [];
    const taken = judged.find((o) => statusOf(o.id) === "collected");
    const rep = picked ?? taken ?? options[0];
    const got = taken !== undefined && !pickUnknownOf(group);
    const unsure = !got && judged.some((o) => statusOf(o.id) === "unconfirmed");
    rows.push({ buff: rep, counts: got, unsure });
  }

  for (const { buff, counts, unsure } of rows) {
    const act = index.data.acts.find((a) => a.id === buff.act);
    const row = out[buff.act];
    if (!act || !row) continue;
    const order = index.actOrder.get(buff.act);
    for (const target of [row[buff.kind], out.all[buff.kind]]) {
      if (counts) target.collected += buff.amount;
      if (unsure) target.unconfirmed += buff.amount;
      if (curOrder !== undefined && order !== undefined && order <= curOrder)
        target.soFar += buff.amount;
      if (appliesTo(act, latestVersion)) target.campaign += buff.amount;
    }
  }
  return out;
}

/** Groups proven by a stand-in with the pick unknown, per act and `all` (DESIGN_1_0
 * §5.1): collected as a group, so kept apart from the per-kind sums. */
export function pickUnknownTotals(
  index: QuestIndex,
  pickUnknownOf: (group: string) => boolean,
): Record<string, number> {
  const out: Record<string, number> = { all: 0 };
  for (const a of index.data.acts) out[a.id] = 0;
  const seen = new Set<string>();
  for (const b of index.data.buffs) {
    const g = b.choiceGroup;
    if (g === undefined || seen.has(g)) continue;
    seen.add(g);
    if (!pickUnknownOf(g) || out[b.act] === undefined) continue;
    out[b.act]++;
    out.all++;
  }
  return out;
}

export function versionCheck(
  log: string | null,
  data: string,
): { log: string | null; data: string; newer: boolean } {
  return { log, data, newer: log !== null && compareVersions(log, data) > 0 };
}
