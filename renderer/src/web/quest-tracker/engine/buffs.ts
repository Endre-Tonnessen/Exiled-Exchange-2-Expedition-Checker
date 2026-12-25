// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Buff resolution: which buff a reward line collects, unassigned rewards, choice
// groups and a buff's status. Rules are DESIGN §7 and DECISIONS.md Phase 2,
// decisions 8 and 9.
// Origin: own code. Nothing here names an act, a zone or a reward (§13).
// Read notes/quest-tracker/SOURCES.md before updating.

import type { BuffDef } from "../data/types";
import type { QuestIndex } from "../data/index";
import type { QuestLogEvent } from "../log/events";
import type { CharacterOverrides, CharacterState, Unassigned } from "./state";

export type BuffStatus =
  | "collected"
  | "here"
  | "unconfirmed"
  | "missed"
  | "ahead";

type RewardEvent = Extract<QuestLogEvent, { kind: "received" | "points" }>;

export type RewardResult =
  | { buff: string }
  | { unassigned: Unassigned }
  | { ignored: "no-campaign-area" | "no-text-match" };

/** `<at>|<text or pool:amount>|<n>`, n counting identical keys before it
 * (Decision 9). `base` is the key without n, for the per-character counter. */
function eventKeyOf(
  ch: CharacterState,
  ev: RewardEvent,
): { key: string; base: string } {
  const what = ev.kind === "received" ? ev.stat : `${ev.pool}:${ev.amount}`;
  const base = `${ev.at ?? ""}|${what}`;
  return { key: `${base}|${ch.keyCounts.get(base) ?? 0}`, base };
}

/** The act a reward belongs to: the current area's, else the last campaign area's
 * (a reward granted in a hideout or map belongs to the act just left). */
function currentAct(ch: CharacterState, index: QuestIndex): string | null {
  const here = ch.area === null ? null : index.areaAct(ch.area);
  return here ?? (ch.campaignArea === null ? null : index.areaAct(ch.campaignArea));
}

/** `<at>|npc:<speaker>|<n>`: the key a stand-in line collects a plain buff under. */
const standInBase = (at: string | null | undefined, speaker: string) =>
  `${at ?? ""}|npc:${speaker}`;

/** True when a `collected` key comes from a stand-in line, not a reward line. Speaker
 * names have no `|`, and no reward text starts with `npc:`. */
export function isStandInKey(key: string | undefined): boolean {
  return key !== undefined && /\|npc:[^|]*\|\d+$/.test(key);
}

function candidates(index: QuestIndex, ev: RewardEvent): BuffDef[] {
  if (ev.kind === "received") return index.buffsByText.get(ev.stat) ?? [];
  return index.pointBuffs.filter(
    (b) => b.points?.pool === ev.pool && b.points.amount === ev.amount,
  );
}

export function resolveReward(
  ch: CharacterState,
  ev: RewardEvent,
  index: QuestIndex,
  eventKey: string,
): RewardResult {
  const all = candidates(index, ev);
  if (ev.kind === "received" && all.length === 0)
    return { ignored: "no-text-match" };

  // Points outside a campaign area (maps, hideout) are ignored, except in a zone a
  // buff lists in `landsIn`: rewards land wherever the player is when granted, and one
  // 1.0 pair was measured in the endgame town right after the last act (RESEARCH_1_0 §5).
  const here = ch.area === null ? null : index.areaAct(ch.area);
  if (ev.kind === "points" && here === null) {
    const area = ch.area;
    const landed = all.find(
      (b) =>
        area !== null &&
        !ch.collected.has(b.id) &&
        (b.landsIn?.includes(area) ?? false),
    );
    return landed ? { buff: landed.id } : { ignored: "no-campaign-area" };
  }
  const act = currentAct(ch, index);
  if (act === null) return { ignored: "no-campaign-area" };

  const open = all.filter((b) => !ch.collected.has(b.id));
  const byArea = open.find(
    (b) => ch.area !== null && b.areas.includes(ch.area),
  );
  if (byArea) return { buff: byArea.id };
  const inAct = open.filter((b) => b.act === act);
  if (inAct.length === 1) return { buff: inAct[0].id };

  return {
    unassigned:
      ev.kind === "received"
        ? { key: eventKey, act, text: ev.stat }
        : {
            key: eventKey,
            act,
            points: {
              pool: ev.pool as "passive" | "weapon-set",
              amount: ev.amount,
            },
          },
  };
}

/** What drift counting needs from an applied event (choice options aren't drift). */
export type BuffOutcome =
  | { drift: "no-text-match"; text: string }
  | { drift: "unassigned-points" }
  | null;

/** Applies a received, lost or points event to a character's buff state. */
export function applyBuffEvent(
  ch: CharacterState,
  ev: QuestLogEvent,
  index: QuestIndex,
  assign: Record<string, string> = {},
): BuffOutcome {
  if (ev.kind === "lost") {
    // Losing another option changes nothing.
    const plain: BuffDef[] = [];
    for (const b of index.buffsByText.get(ev.stat) ?? []) {
      if (b.choiceGroup) {
        if (ch.choice.get(b.choiceGroup) === b.id)
          ch.choice.set(b.choiceGroup, null);
      } else if (ch.collected.has(b.id)) plain.push(b);
    }
    // A plain buff lost with a choice (e.g. the fixed +1 Charm Slot beside the altar's
    // options) is granted again on the swap; un-collect it so that re-grant finds its
    // buff instead of becoming unassigned. Measured: Act 2, Valley of the Titans.
    // When the text belongs to several collected buffs, the one for the current area
    // goes first, then the latest collected. Not re-granted: stays uncollected, as an
    // option does (its pick is null).
    if (plain.length > 0) {
      const order = [...ch.collected.keys()];
      const lost =
        plain.find((b) => ch.area !== null && b.areas.includes(ch.area)) ??
        plain.reduce((a, b) =>
          order.indexOf(b.id) > order.indexOf(a.id) ? b : a,
        );
      ch.collected.delete(lost.id);
    }
    return null;
  }
  if (ev.kind === "npc") {
    applyStandIn(ch, ev, index);
    return null;
  }
  if (ev.kind !== "received" && ev.kind !== "points") return null;

  if (ev.kind === "received") {
    const opt = (index.buffsByText.get(ev.stat) ?? []).find(
      (b) => b.choiceGroup,
    );
    if (opt?.choiceGroup) {
      // Bypasses resolveReward on purpose: no campaign-area gate, and the drift
      // counter doesn't see it.
      const k = eventKeyOf(ch, ev);
      ch.choice.set(opt.choiceGroup, opt.id);
      if (!ch.collected.has(opt.id)) ch.collected.set(opt.id, k.key);
      ch.keyCounts.set(k.base, (ch.keyCounts.get(k.base) ?? 0) + 1);
      return null;
    }
    // Before 1.0 a stand-in line and its buff's reward line both come, in either order
    // (Ignagduk's reward came up to 83 s before her line). Line first: the stand-in has
    // collected the buff, so the reward line would find no open buff and turn up as
    // unassigned. It is that buff's own reward: it takes over the key, so the buff
    // reads as proven by the log; once re-keyed, a later identical line resolves as
    // usual. Same act only: "+30 to Spirit" is a stand-in buff in two acts.
    const act = currentAct(ch, index);
    const byLine = (index.buffsByText.get(ev.stat) ?? []).find(
      (b) => b.act === act && isStandInKey(ch.collected.get(b.id)),
    );
    if (byLine) {
      const k = eventKeyOf(ch, ev);
      ch.collected.set(byLine.id, k.key);
      ch.keyCounts.set(k.base, (ch.keyCounts.get(k.base) ?? 0) + 1);
      return null;
    }
  }
  const { key, base } = eventKeyOf(ch, ev);
  const res = resolveReward(ch, ev, index, key);
  let outcome: BuffOutcome = null;
  if ("buff" in res) ch.collected.set(res.buff, key);
  else if ("unassigned" in res) {
    if (ev.kind === "points") outcome = { drift: "unassigned-points" };
    // Kept in the list so a saved assignment can be cleared again; the engine's
    // unassigned() hides assigned keys. A saved assignment collects in log order,
    // so later identical events see that buff as taken (replay-stable).
    ch.unassigned.push(res.unassigned);
    const chosen = assign[key];
    if (chosen !== undefined) ch.collected.set(chosen, key);
  } else {
    return res.ignored === "no-text-match" && ev.kind === "received"
      ? { drift: "no-text-match", text: ev.stat }
      : null;
  }
  ch.keyCounts.set(base, (ch.keyCounts.get(base) ?? 0) + 1);
  return outcome;
}

/** A stand-in line (DESIGN_1_0 §5.2) said in its own area collects a plain buff like a
 * points line does, or proves its whole choice group: the log can't name the pick, so
 * `choice` is left alone. Repeats (a later visit says it again) change nothing.
 * Chat never gets here: the parser drops `# $ % @ &` lines before speaker matching. */
function applyStandIn(
  ch: CharacterState,
  ev: Extract<QuestLogEvent, { kind: "npc" }>,
  index: QuestIndex,
): void {
  for (const { buff, standIn } of index.standInsBySpeaker.get(ev.speaker) ?? []) {
    if (ch.area !== standIn.area || !ev.text.startsWith(standIn.text)) continue;
    if (buff.choiceGroup) {
      ch.provenGroups.add(buff.choiceGroup);
    } else if (!ch.collected.has(buff.id)) {
      // Keyed like a reward event, so it reads the same in `collected`.
      const base = standInBase(ev.at, ev.speaker);
      const n = ch.keyCounts.get(base) ?? 0;
      ch.collected.set(buff.id, `${base}|${n}`);
      ch.keyCounts.set(base, n + 1);
    }
  }
}

export function choicePick(ch: CharacterState, group: string): string | null {
  return ch.choice.get(group) ?? null;
}

/** A stand-in proved the group was taken, but nothing names the pick: no reward line
 * (pre-1.0) and no option ticked by hand. Such a group is collected as a group, of
 * unknown kind (DESIGN_1_0 §5.1). */
export function groupPickUnknown(
  ch: CharacterState,
  ov: CharacterOverrides | undefined,
  index: QuestIndex,
  group: string,
): boolean {
  if (!ch.provenGroups.has(group) || choicePick(ch, group) !== null) return false;
  return !index.data.buffs.some(
    (b) => b.choiceGroup === group && ov?.items[`buff:${b.id}`]?.done === true,
  );
}

export function buffStatus(
  ch: CharacterState,
  ov: CharacterOverrides | undefined,
  index: QuestIndex,
  buff: BuffDef,
): BuffStatus {
  const done = ov?.items[`buff:${buff.id}`]?.done ?? null;
  const has =
    ch.collected.has(buff.id) ||
    ch.unassigned.some((u) => ov?.assign[u.key] === buff.id);
  // A choice option counts only while it is the current pick.
  const picked = buff.choiceGroup
    ? ch.choice.get(buff.choiceGroup) === buff.id
    : true;
  // A stand-in proved the group but not the pick, so every option reads collected —
  // unless a pre-1.0 reward line or a hand tick named the pick, which then wins
  // (DESIGN_1_0 §5.1). The view shows such a group as one row and the totals count it
  // apart from every kind (groupPickUnknown).
  const pick = buff.choiceGroup ? ch.choice.get(buff.choiceGroup) : undefined;
  const proven =
    buff.choiceGroup !== undefined &&
    groupPickUnknown(ch, ov, index, buff.choiceGroup);
  if (done === true || (done !== false && ((has && picked) || proven)))
    return "collected";
  if (ch.area !== null && buff.areas.includes(ch.area)) return "here";
  // Been there, no proof: 1.0 logs no reward line for most buffs, so the log can't
  // tell taken from skipped. A points buff's line always comes when it is taken, so
  // it skips this rung; so does an option whose group's pick a reward line named, and
  // a `texts` buff on an early-access log, where the reward line always came.
  // Towns count only for a buff with no other area: every run passes through them,
  // and they are listed as landing zones, so counting them would hide sure misses.
  const nonTown = buff.areas.filter((a) => !index.isTown(a));
  const proofAreas = nonTown.length > 0 ? nonTown : buff.areas;
  // A hand "not taken" is the player's word, so it never reads as an assumed take
  // (DESIGN_UI §5.3): once the act is left it is a sure miss.
  if (
    done !== false &&
    !buff.points &&
    !(ch.earlyAccess && buff.texts) &&
    (pick ?? null) === null &&
    proofAreas.some((a) => ch.visited.has(a))
  )
    return "unconfirmed";
  // The furthest act ever entered, so going back never turns missed into ahead.
  const buffOrder = index.actOrder.get(buff.act);
  if (buffOrder !== undefined && ch.furthestAct > buffOrder) return "missed";
  return "ahead";
}
