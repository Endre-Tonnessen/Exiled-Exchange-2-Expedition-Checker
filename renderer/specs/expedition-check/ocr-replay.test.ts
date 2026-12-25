import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseLine } from "@/web/expedition-check/parsing";
import {
  FIXTURES,
  TRUTH_DIR,
  loadOcrSnapshot,
  loadTruth,
  matchLinesToTruth,
  parseSnapshotLines,
  walk,
} from "./replay-support";

// Replays recorded Windows OCR output (main/specs/fixtures/ocr/, see the README
// section "OCR snapshots") through the price-check's own parse step and grades
// it against the fixtures' ground truth (`rows[].rewardText`). This guards the
// text side the way the rune suite guards the pixel side: a change to
// normalizeQuantityPrefix or parseLine that loses rows shows up as a score drop.
//
// The scores are golden (ocr-baseline.json): they record HOW MUCH we get right,
// never the answers. Imported fixtures that score low are expected and recorded
// as they are. The truth is never filled from our output.
//
//   UPDATE_OCR_BASELINE=1 npx --no -- vitest run specs/expedition-check/ocr-replay
//
// re-records after an improvement (or a new fixture).

// Snapshot loading, truth walking and the line-to-truth pairing live in
// replay-support.ts, shared with rune-replay.test.ts.
const BASELINE_PATH = path.join(FIXTURES, "ocr-baseline.json");
const UPDATING = process.env.UPDATE_OCR_BASELINE === "1";

export interface OcrScore {
  /** Truth rows whose rewardText parses; the denominator. */
  truthRows: number;
  matched: number;
  exactQty: number;
  /** Truth rows nothing matched. */
  missed: number;
  /** Parsed OCR rows that matched no truth row. */
  phantom: number;
  /** Truth rows whose own rewardText parseLine rejects: not gradable, not "missed". */
  truthUnparsed: number;
}

export function scoreReplay(
  lineTexts: string[],
  truthTexts: string[],
): OcrScore {
  const parsed = parseSnapshotLines(lineTexts);
  const truthParsed = truthTexts.map((t) => parseLine(t));
  const truthCount = truthParsed.filter((r) => r !== null).length;
  let matched = 0;
  let exactQty = 0;
  let phantom = 0;
  matchLinesToTruth(parsed, truthParsed).forEach((i, k) => {
    if (i < 0) {
      phantom++;
      return;
    }
    matched++;
    if (truthParsed[i]!.quantity === parsed[k].quantity) exactQty++;
  });
  return {
    truthRows: truthCount,
    matched,
    exactQty,
    missed: truthCount - matched,
    phantom,
    truthUnparsed: truthTexts.length - truthCount,
  };
}

interface Case {
  name: string;
  truthTexts: string[] | null; // null = no gradable truth
  lines: string[] | null; // null = no snapshot
}

function loadCases(): Case[] {
  return walk(TRUTH_DIR).map((name) => {
    const truth = loadTruth(name);
    // Rows with no rewardText are optional markers (a clipped or "Undiscovered" row that
    // only exists so the detector suites can account for it): nothing to grade here, and
    // keeping them would make the whole fixture ungradable.
    const texts = (truth.rows ?? []).filter((r) => r.rewardText !== undefined).map((r) => r.rewardText);
    const gradable =
      texts.length > 0 && texts.every((t) => typeof t === "string" && t);
    const lines = loadOcrSnapshot(truth.image)?.lines.map((l) => l.text) ?? null;
    return {
      name,
      truthTexts: gradable ? (texts as string[]) : null,
      lines,
    };
  });
}

function loadBaseline(): Record<string, OcrScore> {
  if (!fs.existsSync(BASELINE_PATH)) return {};
  return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));
}

// A baseline entry whose fixture is no longer graded (snapshot deleted, truth
// rewardText removed) would otherwise drop its floor without any failure.
function missingFloors(
  baseline: Record<string, OcrScore>,
  scores: Record<string, OcrScore>,
): string[] {
  return Object.keys(baseline)
    .filter((k) => !(k in scores))
    .map((k) => `${k}: has a baseline entry but was not graded (no snapshot or no truth rewardText)`);
}

describe("missingFloors", () => {
  const sc = { truthRows: 1, matched: 1, exactQty: 1, missed: 0, phantom: 0, truthUnparsed: 0 };
  it("reports a baseline entry that has no score", () => {
    expect(missingFloors({ a: sc, b: sc }, { a: sc })).toHaveLength(1);
    expect(missingFloors({ a: sc }, { a: sc })).toEqual([]);
  });
});

describe("scoreReplay", () => {
  it("scores the panel title alone as zero rows: parseLine rejects it", () => {
    // 'phantom only if parseLine accepts the title': it does not.
    const s = scoreReplay(["Runeshape Combinations"], ["1x Chaos Orb"]);
    expect(s.phantom).toBe(0);
    expect(s.matched).toBe(0);
    expect(s.missed).toBe(1);
  });

  it("repairs a misread quantity prefix before parsing, and matches once", () => {
    const s = scoreReplay(
      ["IX Chaos Orb", "1x Chaos Orb"],
      ["1x Chaos Orb", "2x Divine Orb"],
    );
    expect(s).toMatchObject({
      matched: 1,
      exactQty: 1,
      missed: 1,
      phantom: 1,
    });
  });

  it("counts a quantity mismatch as matched but not exact", () => {
    const s = scoreReplay(["3x Chaos Orb"], ["1x Chaos Orb"]);
    expect(s).toMatchObject({ matched: 1, exactQty: 0, phantom: 0 });
  });
});

describe("OCR golden replay", () => {
  const cases = loadCases();
  const baseline = loadBaseline();
  const scores: Record<string, OcrScore> = {};
  const skipped: string[] = [];

  it("replays every fixture and holds the recorded scores", () => {
    const rows: Record<string, string | number>[] = [];
    const failures: string[] = [];
    for (const c of cases) {
      if (!c.truthTexts || !c.lines) {
        skipped.push(c.name);
        continue;
      }
      const s = scoreReplay(c.lines, c.truthTexts);
      scores[c.name] = s;
      rows.push({
        fixture: c.name,
        truth: s.truthRows,
        matched: s.matched,
        exactQty: s.exactQty,
        missed: s.missed,
        phantom: s.phantom,
        truthUnparsed: s.truthUnparsed,
      });
      const prev = baseline[c.name];
      if (!prev) {
        failures.push(`${c.name}: no baseline entry`);
        continue;
      }
      if (s.matched < prev.matched)
        failures.push(`${c.name}: matched ${s.matched} < ${prev.matched}`);
      if (s.exactQty < prev.exactQty)
        failures.push(`${c.name}: exactQty ${s.exactQty} < ${prev.exactQty}`);
      if (s.phantom > prev.phantom)
        failures.push(`${c.name}: phantom ${s.phantom} > ${prev.phantom}`);
    }
    const sum = (k: keyof OcrScore) =>
      Object.values(scores).reduce((a, s) => a + s[k], 0);
    console.table(rows);
    console.log(
      `OCR replay totals: matched ${sum("matched")}/${sum("truthRows")}, ` +
        `exact qty ${sum("exactQty")}, phantom ${sum("phantom")}, ` +
        `truthUnparsed ${sum("truthUnparsed")}; skipped (no truth rewardText ` +
        `or no snapshot): ${skipped.length ? skipped.join(", ") : "none"}`,
    );

    failures.push(...missingFloors(baseline, scores));

    if (UPDATING) {
      fs.writeFileSync(
        BASELINE_PATH,
        JSON.stringify(scores, null, 2) + "\n",
      );
        console.log(`Re-recorded baseline: ${BASELINE_PATH}`);
      return;
    }
    expect(failures, "re-record with UPDATE_OCR_BASELINE=1").toEqual([]);
  });
});
