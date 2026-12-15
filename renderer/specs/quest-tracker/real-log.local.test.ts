// Local-only parse check over the owner's real Client.txt: for every line main's
// reader would forward (isQuestLogMarker), does parseLine turn it into an event?
// DESIGN.md §9 wants the failure count at ~0 before Phase 2. Prints COUNTS and
// MASKED shapes only (letters → x, digits → 9, the marker phrase kept), never a log
// line. Skipped when the file is absent (CI, fresh clones). Origin: written for this
// fork. Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect } from "vitest";
import { createReadStream, existsSync } from "fs";
import path from "path";
import { createInterface } from "readline";
import { QUEST_LOG_MARKERS, isQuestLogMarker } from "@ipc/quest-log";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { compareVersions } from "@/web/quest-tracker/data/version";
import { loadQuestDataFromDisk } from "./support/disk-data";
import { parseLine } from "@/web/quest-tracker/log/parse-line";
import {
  classifyUnparsed,
  textAfterPrefix,
} from "@/web/quest-tracker/log/marker-check";

const logPath =
  process.env.EE2_QT_LOG ??
  path.resolve(__dirname, "../../../own/Logs/Client.txt");

function mask(text: string, marker: string): string {
  return text
    .split(marker)
    .map((part) => part.replace(/[A-Za-z]/g, "x").replace(/\d/g, "9"))
    .join(marker);
}

interface Count {
  total: number;
  parsed: number;
  chatLike: number;
  failed: number;
  shapes: string[];
}

describe.runIf(existsSync(logPath))("real log: marker lines parse (local)", () => {
  it("every non-chat marker line becomes an event", async () => {
    const counts = new Map<string, Count>(
      QUEST_LOG_MARKERS.map((m) => [
        m,
        { total: 0, parsed: 0, chatLike: 0, failed: 0, shapes: [] },
      ]),
    );
    const lines = createInterface({
      input: createReadStream(logPath, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    for await (const line of lines) {
      const marker = QUEST_LOG_MARKERS.find((m) => line.includes(m));
      if (!marker) continue;
      const c = counts.get(marker)!;
      c.total++;
      if (parseLine(line) !== null) {
        c.parsed++;
        continue;
      }
      if (classifyUnparsed(line) === "chat") {
        c.chatLike++;
        continue;
      }
      c.failed++;
      if (c.shapes.length < 3) c.shapes.push(mask(textAfterPrefix(line), marker));
    }

    let failed = 0;
    for (const [marker, c] of counts) {
      failed += c.failed;
      console.log(
        `[real-log] ${marker}: total=${c.total} parsed=${c.parsed} chatLike=${c.chatLike} failed=${c.failed}`,
      );
      for (const s of c.shapes) console.log(`[real-log]   shape: ${s}`);
    }
    expect(failed).toBe(0);
  }, 120_000);

  // Replays the whole forwarded log through the engine (plan Task 8). COUNTS only:
  // characters print as #1..#n, never names; area codes and game reward texts are
  // game data and may appear in the drift counts.
  it("engine replay prints counts only", async () => {
    const data = await loadQuestDataFromDisk();
    const forwarded: string[] = [];
    const lines = createInterface({
      input: createReadStream(logPath, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    for await (const line of lines) if (isQuestLogMarker(line)) forwarded.push(line);

    const engine = new QuestEngine(data);
    const t0 = performance.now();
    engine.applyLines(forwarded);
    const ms = Math.round(performance.now() - t0);

    const chars = [...engine.characters().values()];
    const archived = chars.filter((c) => / \(earlier( \d+)?\)$/.test(c.name)).length;
    const out = (s: string) => console.log(`[real-log] ${s}`);
    out(`forwarded lines=${forwarded.length} engine ms=${ms}`);
    out(`characters=${chars.length} archived=${archived}`);
    chars.forEach((c, i) => {
      const perAct: Record<string, number> = {};
      for (const id of c.collected.keys()) {
        const act = data.buffs.find((b) => b.id === id)?.act ?? "?";
        perAct[act] = (perAct[act] ?? 0) + 1;
      }
      out(
        `  #${i + 1}: level=${c.level} routeIndex=${c.routeIndex} collected=${JSON.stringify(perAct)}`,
      );
    });
    // 1.0 status ladder (DESIGN_1_0 §5.1), per character number and act: counts only.
    // A stand-in fired shows as a collected buff whose event key is `<at>|npc:<speaker>|n`
    // (applyStandIn), plus a proven group for choice buffs; the speaker is never printed.
    const standInBuffs = new Set(
      data.buffs.filter((b) => (b.standIns?.length ?? 0) > 0).map((b) => b.id),
    );
    chars.forEach((c, i) => {
      const perAct: Record<
        string,
        { collected: number; unconfirmed: number; missed: number; standIns: number }
      > = {};
      for (const b of data.buffs) {
        const a = (perAct[b.act] ??= {
          collected: 0,
          unconfirmed: 0,
          missed: 0,
          standIns: 0,
        });
        const st = engine.buffStatus(c.name, b.id);
        if (st === "collected") a.collected++;
        else if (st === "unconfirmed") a.unconfirmed++;
        else if (st === "missed") a.missed++;
        if (
          standInBuffs.has(b.id) &&
          (/\|npc:/.test(c.collected.get(b.id) ?? "") ||
            (b.choiceGroup !== undefined && c.provenGroups.has(b.choiceGroup)))
        )
          a.standIns++;
      }
      out(`  #${i + 1} status per act=${JSON.stringify(perAct)}`);
    });
    out(`unassigned=${chars.reduce((n, c) => n + c.unassigned.length, 0)}`);
    // What the unassigned rewards are: game reward text (or points pool) and act, counts only.
    const unassignedBy: Record<string, number> = {};
    for (const c of chars)
      for (const u of c.unassigned) {
        const k = `${u.act}: ${u.text ?? `${u.points?.amount} ${u.points?.pool} points`}`;
        unassignedBy[k] = (unassignedBy[k] ?? 0) + 1;
      }
    out(`unassigned by text=${JSON.stringify(unassignedBy)}`);
    out(`excludedReceived=${engine.stats().excludedReceived}`);
    const vc = engine.versionCheck();
    out(`versionCheck log=${vc.log} data=${vc.data} newer=${vc.newer}`);
    // The log's newest version may have no campaign events yet (no drift entry):
    // then report the newest version that has one.
    const drift = engine.drift();
    // drift() orders keys by compareVersions with "unknown" first, so the last is newest.
    const versions = Object.keys(drift).sort((a, b) =>
      a === b ? 0 : a === "unknown" ? -1 : b === "unknown" ? 1 : compareVersions(a, b),
    );
    const latest = vc.log !== null && drift[vc.log] ? vc.log : versions[versions.length - 1];
    out(`drift versions=${versions.join(",")}`);
    out(`drift latest=${latest} ${JSON.stringify(drift[latest])}`);
    // Unmatched texts received while in an Act 1-4 area, by reward text: the ones a
    // buffs.json fix would cover. Tracks the last area event.
    const unmatchedByAct: Record<string, Record<string, number>> = {};
    const known = new Set(data.buffs.flatMap((b) => b.texts?.map((t) => t.text) ?? []));
    let area = "";
    for (const line of forwarded) {
      const ev = parseLine(line);
      if (ev?.kind === "area") area = ev.code;
      const act = /^G([1-4])_/.exec(area)?.[1];
      if (ev?.kind === "received" && act && !known.has(ev.stat)) {
        const m = (unmatchedByAct[`act${act}`] ??= {});
        m[ev.stat] = (m[ev.stat] ?? 0) + 1;
      }
    }
    out(`G1-G4 area unmatched texts per act=${JSON.stringify(unmatchedByAct)}`);
    // Across every version: what the data still misses.
    const unmatched: Record<string, number> = {};
    const unknownByAct: Record<string, Record<string, number>> = {};
    for (const dv of Object.values(drift)) {
      for (const [t, n] of Object.entries(dv.unmatchedTexts)) unmatched[t] = (unmatched[t] ?? 0) + n;
      for (const [c, n] of Object.entries(dv.unknownCodes)) {
        const act = /^G([1-4])_/.exec(c)?.[1];
        if (!act) continue;
        const m = (unknownByAct[`G${act}`] ??= {});
        m[c] = (m[c] ?? 0) + n;
      }
    }
    out(`all versions: unmatchedTexts=${JSON.stringify(unmatched)}`);
    out(`unknown G1-G4 codes per act=${JSON.stringify(unknownByAct)}`);
    expect(drift[latest]?.parserFailures ?? 0).toBe(0);
  }, 120_000);
});
