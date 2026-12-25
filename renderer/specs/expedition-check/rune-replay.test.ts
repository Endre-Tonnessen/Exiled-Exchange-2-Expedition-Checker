import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseLine } from "@/web/expedition-check/parsing";
import { joinEligibleRows } from "@/web/expedition-check/row-join";
import { resolveRowRunes } from "@/web/expedition-check/rune-value";
import type { CombinationTable } from "@/web/expedition-check/rune-identity";
import {
  FIXTURES,
  TRUTH_DIR,
  fixtureGroup,
  isOptionalTruthRow,
  loadCombinationTable,
  loadOcrSnapshot,
  loadTruth,
  loadVisionSnapshot,
  matchLinesToTruth,
  repairLines,
  textOnlyRecipe,
  walk,
  type OcrSnapshotLine,
  type VisionSnapshot,
  type TruthFile,
} from "./replay-support";

// The end-to-end rune replay: recorded OCR (ocr/) plus recorded vision (vision/)
// go through the renderer's own rune path, the way WidgetExpedition.vue runs it:
// parseLine decides which text rows are eligible, joinEligibleRows pairs them
// with strips by vertical position, resolveRowRunes names the recipe's runes from the text and takes gilding from the strip. The result
// is graded against ground truth. No OpenCV, no game, no Windows.
//
// This is the ONE score the rest of the refactor moves (REVIEW Tier 1 #4): later
// tasks add their numbers to RuneReplayScore rather than inventing new yardsticks.
// Like the other suites it records floors (rune-replay-baseline.json), never
// answers, and fails only when a number gets worse.
//
//   UPDATE_RUNE_REPLAY_BASELINE=1 npx --no -- vitest run specs/expedition-check/rune-replay
//
// re-records after an improvement (or a new fixture).

const BASELINE_PATH = path.join(FIXTURES, "rune-replay-baseline.json");
const UPDATING = process.env.UPDATE_RUNE_REPLAY_BASELINE === "1";

export interface RuneReplayScore {
  /** Truth rows whose rewardText parses; the denominator of joined and countRight. */
  truthRows: number;
  /** Matched truth rows that got a strip from the join. */
  joined: number;
  /** Joined rows whose strip has the truth's cell count. */
  countRight: number;
  /** Gradable matched rows (truth has rune ids) where every predicted runeId equals truth.
   * REDEFINED in Task 5: before it counted joined rows only (182); now every matched row,
   * strip or not (name-first). Compare across tasks with runesRightJoined. */
  runesRight: number;
  /** runesRight restricted to rows that got a strip. The like-for-like successor of
   * the pre-Task-5 runesRight (strip-first, joined rows only): 182 then is not 294 now. */
  runesRightJoined: number;
  /** Truth slots with a defined carriesForward, across matched rows, joined or not. */
  gildGraded: number;
  /** Of those, slots whose predicted carriesForward equals truth (missing counts as wrong). */
  gildRight: number;
  /**
   * Strips with at least one cell that no eligible text row claimed, minus those that sit
   * where the truth has an optional row (see `excusedStrips`).
   */
  phantomStrips: number;
  /** OCR-matched truth rows whose text alone leaves exactly one recipe. */
  textUnique: number;
}

/** The score plus the denominators and the one ceiling not in the headline fields. */
export interface RuneReplayDetail extends RuneReplayScore {
  /** Truth rows an OCR line matched (the denominator of textUnique). */
  matched: number;
  /** Matched rows whose truth has rune ids (the denominator of runesRight). */
  runesGraded: number;
  /** Text-unique rows that are gradable. */
  textGraded: number;
  /** Of those, rows whose single recipe's runes differ from truth. A ceiling. */
  textWrong: number;
  /**
   * Gradable matched rows that SHOW runes (a non-empty answer) differing from truth. A
   * ceiling, and the promise behind "correctness over coverage": an ambiguous row answers
   * [] (not counted here), it never guesses. Pins notes/expedition/README.md's "0 wrong".
   */
  runesWrong: number;
  /** Slots predicted gilded (carriesForward true) whose truth is false. A ceiling: a
   * wrong "worth propagating" flag is worse than an unread (null) slot. */
  gildFalsePos: number;
}

const EMPTY: RuneReplayDetail = {
  truthRows: 0,
  joined: 0,
  countRight: 0,
  runesRight: 0,
  runesRightJoined: 0,
  gildGraded: 0,
  gildRight: 0,
  phantomStrips: 0,
  textUnique: 0,
  matched: 0,
  runesGraded: 0,
  textGraded: 0,
  textWrong: 0,
  runesWrong: 0,
  gildFalsePos: 0,
};

type Fractions = { y: number; height: number };

/**
 * An OCR line's box as fractions of the capture region. The words are pixels of
 * the whole image; the vision snapshot's region (the whole image when the truth
 * says null) says which part of it production would have cropped to. Mirrors
 * WindowsOcr.ts: the line box is the union of its words' boxes.
 */
export function lineFractions(
  line: OcrSnapshotLine,
  imageHeight: number,
  region: { y: number; height: number },
): Fractions {
  if (line.words.length === 0) return { y: 0, height: 0 };
  const top = Math.min(...line.words.map((w) => w.y));
  const bottom = Math.max(...line.words.map((w) => w.y + w.height));
  return {
    y: (top / imageHeight - region.y) / region.height,
    height: (bottom - top) / imageHeight / region.height,
  };
}

const sameRunes = (a: (string | null)[], b: (string | null | undefined)[]) =>
  a.length === b.length && a.every((r, i) => r === b[i]);

export function scoreFixture(
  truth: TruthFile,
  ocrLines: OcrSnapshotLine[],
  vision: VisionSnapshot,
  imageHeight: number,
  table: CombinationTable,
  /** optional sink: the predicted carriesForward of every matched row, in truth-row order of matching */
  predictedGilding?: (boolean | null)[][],
): RuneReplayDetail {
  const s: RuneReplayDetail = { ...EMPTY };
  const truthRows = truth.rows ?? [];
  // Optional rows (partial or undiscovered) are not graded: they still take part in the
  // text matching below, so an OCR line for a clipped row is absorbed by its own truth row
  // instead of matching a later one, but nothing is counted for them.
  const optional = truthRows.map(isOptionalTruthRow);
  const truthParsed = truthRows.map((r) => parseLine(r.rewardText ?? ""));
  s.truthRows = truthParsed.filter((p, i) => p !== null && !optional[i]).length;

  // The widget's text rows: repaired, non-empty lines, all of them (the title and
  // noise lines included); eligibility is "survived parseLine".
  const rows = ocrLines
    .map((l) => ({ l, text: repairLines([l.text])[0] }))
    .filter((e) => e.text !== undefined)
    .map((e) => ({
      text: e.text,
      ...lineFractions(e.l, imageHeight, vision.region),
    }));
  const parsed = rows.map((r) => parseLine(r.text));
  const strips = vision.result.rows;
  // Capture region width over height in pixels: what the widget computes from the
  // window size, here from the snapshot's image size and recorded region.
  const regionAspect = (vision.region.width * vision.width) / (vision.region.height * vision.height);
  const joined = joinEligibleRows(
    rows,
    strips,
    parsed.map((p) => p !== null),
  );

  const eligibleIdx = rows.map((_, i) => i).filter((i) => parsed[i] !== null);
  const truthOf = matchLinesToTruth(
    eligibleIdx.map((i) => parsed[i]!),
    truthParsed,
  );

  eligibleIdx.forEach((li, k) => {
    const ti = truthOf[k];
    if (ti < 0 || optional[ti]) return;
    s.matched++;
    const row = truthRows[ti];
    const cells = row.cells ?? [];
    const truthIds = cells.map((c) => c.runeId ?? null);
    const gradable = cells.length > 0 && truthIds.every((id) => typeof id === "string");
    const strip = joined[li];

    if (strip) {
      s.joined++;
      if (strip.cells.length === cells.length) s.countRight++;
    }
    // Name-first: the text picks the recipe whether or not a strip joined, and the
    // strip (when there is one) only supplies the count hint and the gilding.
    const predicted = resolveRowRunes(table, null, rows[li].text, strip, regionAspect);
    if (gradable) {
      s.runesGraded++;
      if (sameRunes(predicted.map((r) => r.runeId), truthIds)) {
        s.runesRight++;
        if (strip) s.runesRightJoined++;
      } else if (predicted.length > 0) {
        s.runesWrong++;
      }
    }
    predictedGilding?.push(predicted.map((r) => r.carriesForward));
    cells.forEach((c, i) => {
      if (typeof c.carriesForward !== "boolean") return;
      s.gildGraded++;
      // A null (vision unconfirmed) never equals a boolean, so it counts as wrong.
      if (predicted[i]?.carriesForward === c.carriesForward) s.gildRight++;
      else if (predicted[i]?.carriesForward === true) s.gildFalsePos++;
    });

    const pool = textOnlyRecipe(table, rows[li].text);
    if (pool.length === 1) {
      s.textUnique++;
      if (gradable) {
        s.textGraded++;
        if (!sameRunes(pool[0].runes, truthIds)) s.textWrong++;
      }
    }
  });

  const claimed = new Set(joined.filter((j) => j !== null));
  const unclaimed = strips.filter((st) => st.cells.length > 0 && !claimed.has(st));
  s.phantomStrips = unclaimed.length - excusedStrips(strips, claimed, optional);
  return s;
}

/**
 * How many unclaimed strips sit where the truth has an optional row. The truth has no
 * positions and a clipped row's text is cut or is "Undiscovered" (OCR may give nothing
 * usable), so this goes by order: a strip above the first claimed strip is excused up to
 * the number of optional truth rows before its first graded row, and one below the last
 * claimed strip up to the number of optional rows after its last graded row. Optional
 * rows between graded rows excuse nothing (none exist in the fixtures). Lenient in one
 * case: if OCR missed the text of an edge graded row, its strip is unclaimed beside the
 * optional one and the cap lets one of the two go unreported. Needs a claimed strip to
 * anchor on; with none, nothing is excused.
 */
function excusedStrips(
  strips: VisionSnapshot["result"]["rows"],
  claimed: Set<unknown>,
  optional: boolean[],
): number {
  const withCells = strips.filter((st) => st.cells.length > 0).sort((a, b) => a.y - b.y);
  const first = withCells.findIndex((st) => claimed.has(st));
  if (first < 0) return 0;
  const last = withCells.length - 1 - [...withCells].reverse().findIndex((st) => claimed.has(st));
  const firstGraded = optional.indexOf(false);
  const lastGraded = optional.lastIndexOf(false);
  if (firstGraded < 0) return 0;
  const above = withCells.slice(0, first).length;
  const below = withCells.slice(last + 1).length;
  const leading = firstGraded;
  const trailing = optional.length - 1 - lastGraded;
  return Math.min(above, leading) + Math.min(below, trailing);
}

function add(a: RuneReplayDetail, b: RuneReplayDetail): RuneReplayDetail {
  const out = { ...a };
  for (const k of Object.keys(out) as (keyof RuneReplayDetail)[]) out[k] += b[k];
  return out;
}

// Which direction is "worse" for each number: lower for all but these (ceilings: fail if they rise).
const CEILINGS: (keyof RuneReplayDetail)[] = [
  "phantomStrips",
  "textWrong",
  "runesWrong",
  "gildFalsePos",
];
// Denominators (truthRows, matched, ...) are graded as floors too: a fixture
// that silently drops out lowers them, which then fails like any other drop.
const FIELDS = Object.keys(EMPTY) as (keyof RuneReplayDetail)[];

function compare(
  name: string,
  now: RuneReplayDetail,
  prev: RuneReplayDetail | undefined,
): string[] {
  if (!prev) return [`${name}: no baseline entry`];
  const out: string[] = [];
  for (const k of FIELDS) {
    if (CEILINGS.includes(k) ? now[k] > prev[k] : now[k] < prev[k])
      out.push(`${name}: ${k} ${now[k]} vs recorded ${prev[k]}`);
  }
  return out;
}

const fmt = (s: RuneReplayDetail) =>
  `truthRows ${s.truthRows}; joined ${s.joined}/${s.matched} matched; ` +
  `countRight ${s.countRight}/${s.joined} joined; ` +
  `runesRight ${s.runesRight}/${s.runesGraded} gradable (joined only ${s.runesRightJoined}, wrong ${s.runesWrong}); ` +
  `gildRight ${s.gildRight}/${s.gildGraded} (false positives ${s.gildFalsePos}); phantomStrips ${s.phantomStrips}; ` +
  `textUnique ${s.textUnique}/${s.matched} matched ` +
  `(wrong ${s.textWrong}/${s.textGraded} gradable)`;

describe("lineFractions", () => {
  const line = (y: number, h: number): OcrSnapshotLine => ({
    text: "x",
    words: [{ text: "x", x: 0, y, width: 5, height: h }],
  });
  it("is the plain fraction of the image when the region is the whole image", () => {
    expect(lineFractions(line(20, 10), 100, { y: 0, height: 1 })).toEqual({
      y: 0.2,
      height: 0.1,
    });
  });
  it("is relative to the region when the region is a part of the image", () => {
    const f = lineFractions(line(60, 10), 100, { y: 0.5, height: 0.5 });
    expect(f.y).toBeCloseTo(0.2);
    expect(f.height).toBeCloseTo(0.2);
  });
  it("uses the union of the words' boxes", () => {
    const l: OcrSnapshotLine = {
      text: "a b",
      words: [
        { text: "a", x: 0, y: 10, width: 1, height: 5 },
        { text: "b", x: 5, y: 12, width: 1, height: 10 },
      ],
    };
    expect(lineFractions(l, 100, { y: 0, height: 1 })).toEqual({ y: 0.1, height: 0.12 });
  });
});

describe("textOnlyRecipe", () => {
  const table: CombinationTable = {
    combinations: [
      { name: "Skill Level 20: Skyfall", level: 20, runes: ["a", "b", "c"] },
      { name: "Arcanist's Etcher", level: null, quantity: 2, runes: ["a", "b"] },
      { name: "Arcanist's Etcher", level: null, quantity: 4, runes: ["c", "d"] },
      { name: "Chaos Orb", level: null, quantity: 3, runes: ["a", "b"] },
      { name: "Chaos Orb", level: null, quantity: 3, runes: ["c", "d", "e"] },
    ],
  };
  it("is unique when name (and quantity) leave one recipe", () => {
    expect(textOnlyRecipe(table, "Skill Level 20: Skyfall")).toHaveLength(1);
    expect(textOnlyRecipe(table, "2x Arcanist's Etcher")).toHaveLength(1);
  });
  it("does not filter by cell count: two recipes of different length stay ambiguous", () => {
    expect(textOnlyRecipe(table, "3x Chaos Orb")).toHaveLength(2);
  });
  it("finds nothing for an unknown reward", () => {
    expect(textOnlyRecipe(table, "7x Totally Unknown Reward Name")).toEqual([]);
  });
});

describe("fixtureGroup", () => {
  it("derives the group from the image path", () => {
    expect(fixtureGroup("Basic_test_1/a.bmp")).toBe("own");
    expect(fixtureGroup("external/exile-appraiser/a.png")).toBe("EA");
    expect(fixtureGroup("external/runehelper/1920/a.png")).toBe("RH 1920");
    expect(fixtureGroup("external/runeshape-price-checker/a.png")).toBe("RS");
  });
});

describe("gilding from the gold profile", () => {
  // Review focus: rows with two gilded slots. Task 5 (cell classification only)
  // read the last slot of every 1440p-6 row as plain; the slot profile finds it.
  it("RS 1440p-6 gilding is better than Task 5's 29/40", () => {
    const image = "external/runeshape-price-checker/1440p-6.png";
    const truth = loadTruth("external/runeshape-price-checker/1440p-6.json");
    const ocr = loadOcrSnapshot(image)!;
    const vision = loadVisionSnapshot(image)!;
    const gilding: (boolean | null)[][] = [];
    const s = scoreFixture(truth, ocr.lines, vision, ocr.height, loadCombinationTable(), gilding);
    // 34 graded slots (40 before row 0, cut by the capture's top, became optional); the rest
    // read null (no strip joined, or a slot too weak to call).
    expect(s.gildGraded).toBe(34);
    expect(s.gildRight).toBeGreaterThanOrEqual(34);
    // Review focus 5: a row with two gilded slots reports both.
    const truthTwo = (truth.rows ?? []).filter(
      (r) => (r.cells ?? []).filter((c) => c.carriesForward === true).length >= 2,
    );
    expect(truthTwo.length).toBeGreaterThan(0);
    expect(gilding.some((g) => g.filter((x) => x === true).length >= 2)).toBe(true);
  });
});

describe("rune replay", () => {
  it("replays every fixture and holds the recorded floors", () => {
    const table = loadCombinationTable();
    const groups: Record<string, RuneReplayDetail> = {};
    const skipped: string[] = [];
    for (const name of walk(TRUTH_DIR)) {
      const truth = loadTruth(name);
      // Rows without rewardText are optional markers (see ocr-replay.test.ts): not a reason
      // to skip the fixture.
      const texts = (truth.rows ?? []).filter((r) => r.rewardText !== undefined).map((r) => r.rewardText);
      const gradable = texts.length > 0 && texts.every((t) => typeof t === "string" && t);
      const ocr = loadOcrSnapshot(truth.image);
      const vision = loadVisionSnapshot(truth.image);
      // Same gate as ocr-replay, so truthRows adds up to the same 351.
      if (!gradable || !ocr || !vision) {
        skipped.push(name);
        continue;
      }
      const g = fixtureGroup(truth.image);
      groups[g] = add(
        groups[g] ?? EMPTY,
        scoreFixture(truth, ocr.lines, vision, ocr.height, table),
      );
    }
    const order = Object.keys(groups).sort((a, b) =>
      a === "own" ? -1 : b === "own" ? 1 : a.localeCompare(b),
    );
    const total = order.reduce((a, g) => add(a, groups[g]), EMPTY);
    const all: Record<string, RuneReplayDetail> = {};
    for (const g of order) all[g] = groups[g];
    all.TOTAL = total;

    console.table(all);
    console.log(`Rune replay TOTAL: ${fmt(total)}; skipped: ${skipped.join(", ") || "none"}`);

    const prev: Record<string, RuneReplayDetail> = fs.existsSync(BASELINE_PATH)
      ? JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"))
      : {};

    if (UPDATING) {
      for (const [g, s] of Object.entries(all)) {
        const p = prev[g];
        const changed = FIELDS.filter((k) => !p || p[k] !== s[k]).map(
          (k) => `${k} ${p ? p[k] : "-"} -> ${s[k]}`,
        );
        console.log(`${g}: ${changed.length ? changed.join(", ") : "unchanged"}`);
      }
      fs.writeFileSync(BASELINE_PATH, JSON.stringify(all, null, 2) + "\n");
      console.log(`Re-recorded baseline: ${BASELINE_PATH}`);
      return;
    }

    const failures: string[] = [];
    for (const [g, s] of Object.entries(all)) failures.push(...compare(g, s, prev[g]));
    for (const g of Object.keys(prev))
      if (!(g in all)) failures.push(`${g}: has a baseline entry but was not graded`);
    expect(failures, "re-record with UPDATE_RUNE_REPLAY_BASELINE=1").toEqual([]);
  });
});
