// The detector, run over real panel captures and graded against hand-dictated
// ground truth.
//
// THIS SUITE MEASURES, IT DOES NOT GATE. Rune border detection reads a few
// pixels of a stylised in-game frame; it is genuinely brittle, and some cells
// will be wrong at any given moment. A cell it gets wrong is a number to watch,
// not a broken build. So every fixture is graded into a scorecard and compared
// against `specs/fixtures/baseline.json` - the accuracy this code is known to
// have reached. A run fails only when a number goes DOWN. Numbers going up print
// a note telling you to re-record the baseline.
//
//   npx vitest run specs/vision/expedition-runes/panel-detection.test.ts
//   UPDATE_RUNE_BASELINE=1 npx vitest run ...   # re-record after an improvement
//
// Grading rules, carried over from ocr-playground/tests/panel-pipeline.browser-test.mjs:
//   - Rows are paired with truth rows IN ORDER, not by index (see `pairRows`), so
//     one missed or phantom row does not shift every row after it. Cells within a
//     paired row line up by index. A count mismatch is reported as its own number
//     and the paired rows are still graded, because partial signal is what you
//     want while iterating.
//   - Only what the dictation actually says is graded. A cell whose border
//     colour was never named has no `tier` key and is skipped for that check -
//     five of the 95 cells are in that state (all of them caged), and filling
//     them in from what the detector currently reports would make this file
//     agree with the code by construction and measure nothing.
//   - `runeId` is NOT graded here. Identity is resolved in the renderer from the
//     reward text, never from pixels (see EXPEDITION_RUNE_TRACKING.md); it is
//     kept in the fixtures for the renderer-side tests.

import { describe, it, expect, afterAll, vi } from "vitest";
import fs from "fs";
import path from "path";
import { findCvBinDir } from "../../support/cv";
import { locatePanelColumns } from "../../../src/vision/expedition-runes/panel-detector";
import {
  loadAllGroundTruth,
  loadFixtureImage,
  FIXTURES_DIR,
  isOptionalRow,
  type GroundTruth,
} from "../../support/fixtures";

// Substitutes the REAL OpenCV build for the module that normally holds it.
//
// wasm-bindings.ts assigns `cv` inside `initCv()`. The real OpenCV is loaded
// here through the production loader (loadOpenCv, via specs/support/cv.ts), but
// the live `cv` binding has to be a literal export of the replaced module. What
// is NOT exercised by this is `initCv()`'s two lines of glue; everything below
// it is the real thing, running the real OpenCV, on real pixels.
vi.mock("../../../src/vision/wasm-bindings", async () => {
  const { findCvBinDir, loadRealCv } = await import("../../support/cv");
  const dir = findCvBinDir();
  const cv = dir ? await loadRealCv(dir) : null;
  return {
    cv,
    // Same four lines as the real one, which cannot be reused: it closes over
    // the `cv` of the module being replaced, which nothing ever assigns here.
    cvMatFromImage: (img: { width: number; height: number; data: Uint8Array }) => {
      const mat = new cv.Mat(img.height, img.width, cv.CV_8UC4);
      mat.data.set(img.data);
      return mat;
    },
    initCv: async () => {},
  };
});

const { detectExpeditionRunes } = await import(
  "../../../src/vision/expedition-runes/RuneDetector"
);

const BASELINE_PATH = path.join(FIXTURES_DIR, "baseline.json");
const UPDATING = process.env.UPDATE_RUNE_BASELINE === "1";

interface Scorecard {
  /** every row the detector returned, extras included (kept in the baseline for continuity) */
  rowsDetected: number;
  /** graded truth rows only: optional rows (partial or undiscovered) are not counted */
  rowsExpected: number;
  /** min(detected, expected): rows that can pair with a truth row; extra detections do not raise it */
  rowsFound: number;
  /** max(0, detected - expected): rows beyond what the truth has */
  rowsPhantom: number;
  /** rows (of those that line up) whose cell count is exactly right */
  cellCountExact: number;
  /** cells graded for border colour, and how many matched */
  tierCorrect: number;
  tierGraded: number;
  /** every cell that lines up is graded for the succession cage */
  cageCorrect: number;
  cageGraded: number;
  /** optional truth rows the detector returned a row for, and how many there are. Reported only. */
  optionalFound: number;
  optionalTotal: number;
}

type Baseline = Record<
  string,
  Omit<Scorecard, "rowsExpected" | "tierGraded" | "cageGraded" | "rowsFound" | "rowsPhantom" | "optionalFound" | "optionalTotal"> & {
    rowsFound?: number; // absent in baselines recorded before the phantom split
    rowsPhantom?: number;
  }
>;

const VISION_DIR = path.join(FIXTURES_DIR, "vision");

// Snapshot of one detector run. `elapsed` is a timing, so it is dropped: the file
// has to be deterministic. The JSON round trip drops undefined fields and fixes
// key order, so the comparison sees exactly what the file holds.
function visionSnapshot(
  imagePath: string,
  image: { width: number; height: number },
  region: { x: number; y: number; width: number; height: number },
) {
  const { elapsed: _elapsed, ...result } = detectExpeditionRunes(
    image as Parameters<typeof detectExpeditionRunes>[0],
    region,
  );
  return JSON.parse(
    JSON.stringify({
      schema: 1,
      image: imagePath,
      width: image.width,
      height: image.height,
      region,
      result,
    }),
  );
}

const binDir = findCvBinDir();
const fixtures = loadAllGroundTruth();
const results = new Map<string, Scorecard>();

/**
 * Pairs detected rows with truth rows, keeping both in order (truth stores no row
 * positions, so order is all there is). Idea: the best in-order pairing is the one
 * with the most rows whose cell count matches, then the most pairs. Pairing by index
 * instead let one missed or phantom row shift every row after it: on the 4K Saga
 * capture three missed top rows paired Medved with Olroth and each ordinary row with a
 * Saga row, so the cell-count score said little and a fix that added a phantom row at
 * the top would have read as a regression.
 *
 * Optional truth rows (see `isOptionalRow`) take part in the pairing like any other,
 * which keeps the order intact; `grade` then sets the pairs with them aside.
 */
const WILD = -1;

function pairRows(
  got: number[],
  want: number[],
  /** truth rows that are optional: a pair with one is worth half a pair with a graded row */
  optional: boolean[] = [],
): Array<[number, number]> {
  // score[i][j]: best for got[i..] against want[j..], as matches * BIG + pairs. Pairs are
  // counted in halves so a tie goes to the graded row: with one detection and truth
  // [optional top row, graded row] of the same cell count, pairing it with the optional
  // one would read as a miss of the graded row (truth has no positions to tell them apart).
  const BIG = 1000;
  const worth = (j: number) => (optional[j] ? 1 : 2);
  // WILD (-1) in `want` matches any cell count: the scribbled icons of an "Undiscovered" row
  // are counted unreliably by the detector (3 found of 6 on the Exile Appraiser gems capture),
  // and without this its two detections paired with graded rows of the same count, shifting
  // the alignment and reading as a phantom.
  const same = (i: number, j: number) => got[i] === want[j] || want[j] === WILD;
  const score = Array.from({ length: got.length + 1 }, () => new Array<number>(want.length + 1).fill(0));
  for (let i = got.length - 1; i >= 0; i--) {
    for (let j = want.length - 1; j >= 0; j--) {
      const pair = score[i + 1][j + 1] + worth(j) + (same(i, j) ? BIG : 0);
      score[i][j] = Math.max(pair, score[i + 1][j], score[i][j + 1]);
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < got.length && j < want.length) {
    if (score[i][j] === score[i + 1][j + 1] + worth(j) + (same(i, j) ? BIG : 0)) pairs.push([i++, j++]);
    else if (score[i][j] === score[i + 1][j]) i++;
    else j++;
  }
  return pairs;
}

// Optional truth rows (a row the crop cuts, or an "Undiscovered" one) cannot be graded
// fairly, so `grade` leaves them out of both sides: a detection paired with one is not a
// hit and not a phantom, an unpaired one is not a miss, and neither gets a cell count, tier
// or cage grade. They are reported on their own (`optionalFound`), never gated. Before
// this the truth files disagreed about such rows (FINDINGS R48) and the totals mixed
// grading choices with detector changes.
//
// `rowsFound` caps at the graded truth count: counting every detected row let a fixture that
// over-detected (7 found vs 6 truth) hide a miss elsewhere in the total. The end-to-end
// score (names, quantities, cages joined to the text by position, as the renderer does
// it) is the replay test's job, not this suite's.
function grade(
  truth: GroundTruth,
  detected: { rows: Array<{ cells: Array<{ tier?: unknown }> }>; gildedColumns: (boolean | null)[] },
): Scorecard {
  const optional = truth.rows.map(isOptionalRow);
  const pairs = pairRows(
    detected.rows.map((r) => r.cells.length),
    truth.rows.map((r) => (r.undiscovered ? WILD : r.cells.length)),
    optional,
  );
  const optionalFound = pairs.filter(([, t]) => optional[t]).length;
  const gradedExpected = optional.filter((o) => !o).length;
  const gradedDetected = detected.rows.length - optionalFound;
  const score: Scorecard = {
    rowsDetected: detected.rows.length,
    rowsExpected: gradedExpected,
    rowsFound: Math.min(gradedDetected, gradedExpected),
    rowsPhantom: Math.max(0, gradedDetected - gradedExpected),
    cellCountExact: 0,
    tierCorrect: 0,
    tierGraded: 0,
    cageCorrect: 0,
    cageGraded: 0,
    optionalFound,
    optionalTotal: optional.length - gradedExpected,
  };

  for (const [g, t] of pairs) {
    if (optional[t]) continue;
    const got = detected.rows[g];
    const want = truth.rows[t];
    if (got.cells.length === want.cells.length) score.cellCountExact++;

    const cellN = Math.min(got.cells.length, want.cells.length);
    for (let c = 0; c < cellN; c++) {
      if (want.cells[c].tier !== undefined) {
        score.tierGraded++;
        if (got.cells[c].tier === want.cells[c].tier) score.tierCorrect++;
      }
      if (want.cells[c].carriesForward !== undefined) {
        score.cageGraded++;
        // One answer per column for the whole panel, null when the rows disagree.
        if (detected.gildedColumns[c] === want.cells[c].carriesForward) score.cageCorrect++;
      }
    }
  }
  return score;
}

// Five captures that score well unpadded (all rows found, cell counts right), one
// per source, so a loose-crop failure is the locator's and not a weak fixture's.
const LOOSE_FIXTURES = [
  "full_live_images/full_uncropped_5rows.json",
  "More_complex_test_1/full_uncropped_3rows.json",
  "opulent_rune_example/full_uncropped_2rows.json",
  "external/runeshape-price-checker/1440p-1.json",
  "external/runehelper/1920/test03.json",
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 20% of the width left and right, 10% of the height above and below (RuneHelper's
// offsets). Grey noise, alpha 255; "busy" is 24px blocks of 10-230 plus grain.
function padWithSurround(
  img: { width: number; height: number; data: Uint8Array },
  kind: "dark" | "bright" | "busy",
) {
  const rnd = mulberry32(12345);
  const ox = Math.round(img.width * 0.2);
  const oy = Math.round(img.height * 0.1);
  const w = img.width + 2 * ox;
  const h = img.height + 2 * oy;
  const data = new Uint8Array(w * h * 4);
  const blocks = new Map<number, number>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v: number;
      if (kind === "dark") v = 15 + rnd() * 55;
      else if (kind === "bright") v = 150 + rnd() * 90;
      else {
        const key = Math.floor(y / 24) * 10000 + Math.floor(x / 24);
        if (!blocks.has(key)) blocks.set(key, 10 + rnd() * 220);
        v = blocks.get(key)! + rnd() * 30;
      }
      const o = (y * w + x) * 4;
      data[o] = data[o + 1] = data[o + 2] = Math.min(255, Math.round(v));
      data[o + 3] = 255;
    }
  }
  for (let y = 0; y < img.height; y++) {
    data.set(
      img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4),
      ((y + oy) * w + ox) * 4,
    );
  }
  return { width: w, height: h, data };
}

function loadBaseline(): Baseline {
  if (!fs.existsSync(BASELINE_PATH)) return {};
  return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8")) as Baseline;
}

const baseline = loadBaseline();

describe.skipIf(binDir === null)("expedition rune detection against real captures", () => {
  it("has fixtures to grade", () => {
    expect(fixtures.length).toBeGreaterThan(0);
  });

  for (const { name, data } of fixtures) {
    it(`detects ${name}`, () => {
      const image = loadFixtureImage(data.image);
      const rect = data.region ?? { x: 0, y: 0, width: 1, height: 1 };

      const detected = detectExpeditionRunes(image, rect);
      const score = grade(data, detected);
      results.set(name, score);

      if (UPDATING) return;

      const prev = baseline[name];
      if (!prev) {
        // No recorded baseline for this fixture yet - a brand new capture. Report
        // its numbers but do not invent a bar for it to clear.
        console.log(
          `  ${name}: no baseline yet - rows ${score.rowsFound}/${score.rowsExpected} (+${score.rowsPhantom} phantom), ` +
            `cell counts ${score.cellCountExact}/${score.rowsExpected}, ` +
            `opt ${score.optionalFound}/${score.optionalTotal}, ` +
            `tier ${score.tierCorrect}/${score.tierGraded}, cage ${score.cageCorrect}/${score.cageGraded}`,
        );
        return;
      }

      // Soft, so one fixture reports every metric that moved, not just the first.
      expect
        .soft(score.rowsDetected, `${name}: rows detected (expected ${score.rowsExpected})`)
        .toBeGreaterThanOrEqual(prev.rowsDetected);
      expect
        .soft(score.rowsFound, `${name}: rows found, phantoms excluded (expected ${score.rowsExpected})`)
        .toBeGreaterThanOrEqual(prev.rowsFound ?? 0);
      expect
        .soft(score.cellCountExact, `${name}: rows with an exact cell count`)
        .toBeGreaterThanOrEqual(prev.cellCountExact);
      expect
        .soft(score.tierCorrect, `${name}: correct border colours (of ${score.tierGraded} graded)`)
        .toBeGreaterThanOrEqual(prev.tierCorrect);
      expect
        .soft(score.cageCorrect, `${name}: correct succession cages (of ${score.cageGraded} graded)`)
        .toBeGreaterThanOrEqual(prev.cageCorrect);
    });
  }

  it("counts extra detected rows as phantoms, not hits", () => {
    const cell = { tier: "none" as const, carriesForward: false };
    const row = { rewardText: "", cells: [cell] };
    const truth = { notes: "", image: "x.bmp", region: null, rows: Array(6).fill(row) };
    const detected = { rows: Array(7).fill({ cells: [cell] }), gildedColumns: [] };
    const score = grade(truth as GroundTruth, detected);
    expect(score.rowsFound).toBe(6);
    expect(score.rowsPhantom).toBe(1);
  });

  describe("optional truth rows", () => {
    const cell = { tier: "none" as const, carriesForward: false };
    const full = { rewardText: "x", cells: [cell] };
    const mk = (rows: GroundTruth["rows"]) =>
      ({ notes: "", image: "x.bmp", region: null, rows }) as GroundTruth;
    const det = (n: number) => ({ rows: Array(n).fill({ cells: [cell] }), gildedColumns: [false] });

    it("a detection paired with an optional row is neither a hit nor a phantom", () => {
      const score = grade(mk([full, full, { cells: [cell], partial: "bottom" }]), det(3));
      expect(score.rowsExpected).toBe(2);
      expect(score.rowsFound).toBe(2);
      expect(score.rowsPhantom).toBe(0);
      expect(score.optionalFound).toBe(1);
      expect(score.optionalTotal).toBe(1);
      expect(score.cellCountExact).toBe(2);
    });

    it("an undetected optional row is not a miss, and is not graded when found", () => {
      const top = { cells: [{ tier: "blue" as const, carriesForward: true }], partial: "top" as const };
      const score = grade(mk([top, full]), det(1));
      expect(score.rowsExpected).toBe(1);
      expect(score.rowsFound).toBe(1);
      expect(score.optionalFound).toBe(0);
      // the only detection paired with the graded row, so nothing was held against the top row
      expect(score.tierGraded).toBe(1);
      const both = grade(mk([top, full]), det(2));
      expect(both.optionalFound).toBe(1);
      expect(both.tierGraded).toBe(1); // the optional row's own cells are skipped
      expect(both.cageGraded).toBe(1);
    });

    it("an extra detection beyond the optional rows is still a phantom", () => {
      const score = grade(mk([full, { cells: [], undiscovered: true }]), det(3));
      expect(score.rowsPhantom).toBeGreaterThanOrEqual(1);
    });
  });

  it("pairs rows in order, so a phantom or missed row does not shift the rest", () => {
    // phantom 0-cell row on top, then truth 6,6,3 with the middle 6 missed
    expect(pairRows([0, 6, 3], [6, 6, 3])).toEqual([
      [0, 0],
      [1, 1],
      [2, 2],
    ]);
    const counts = (got: number[], want: number[]) =>
      pairRows(got, want).filter(([g, t]) => got[g] === want[t]).length;
    expect(counts([0, 6, 6, 3], [6, 6, 3])).toBe(3); // by index: 0
    expect(counts([6, 3], [6, 6, 6, 3])).toBe(2); // by index: 1
  });

  // Task 3 replays these instead of re-running OpenCV (renderer specs cannot load
  // it), so they must track the detector exactly. Same layout as ocr/: the image's
  // relative path plus ".vision.json".
  for (const { name, data } of fixtures) {
    it(`vision snapshot matches the current detector: ${name}`, () => {
      const image = loadFixtureImage(data.image);
      const region = data.region ?? { x: 0, y: 0, width: 1, height: 1 };
      const snap = visionSnapshot(data.image, image, region);
      const file = path.join(VISION_DIR, `${data.image}.vision.json`);
      if (UPDATING) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(snap, null, 2) + "\n");
        return;
      }
      expect(fs.existsSync(file), `missing ${file}; run with UPDATE_RUNE_BASELINE=1`).toBe(true);
      expect(snap).toEqual(JSON.parse(fs.readFileSync(file, "utf8")));
    });
  }

  it("a cell's box covers the whole icon on a one-line row, not just the search zone (R56)", () => {
    const image = loadFixtureImage("external/runeshape-price-checker/1440p-1.png");
    const { rows } = detectExpeditionRunes(image, { x: 0, y: 0, width: 1, height: 1 });
    // the last row is one line: reward text beside the icons, not under them
    for (const c of rows[rows.length - 1].cells) {
      const shape = (c.height * image.height) / (c.width * image.width);
      expect(shape).toBeGreaterThan(0.8);
      expect(shape).toBeLessThan(1.1);
    }
  });

  // WASM heap leak guard. In OpenCV.js a roi() view keeps the parent buffer alive until the
  // view itself is deleted; the cell crops once leaked the whole crop per detection
  // (measured: 200 x 1000x1000 BGRA, heap 134 MB -> 1074 MB; 134 MB once views are deleted).
  // The heap only grows (emscripten never shrinks it), so its size after a warm-up run is a
  // stable bound. Asserted on the largest fixture so the leak per call dwarfs the bound.
  it("does not grow the WASM heap across repeated detections", async () => {
    const { loadRealCv } = await import("../../support/cv");
    const cv = await loadRealCv(binDir!);
    const heap = () => (cv.HEAPU8 as Uint8Array).length;
    const sizes = fixtures.map((f) => {
      const img = loadFixtureImage(f.data.image);
      return { f, px: img.width * img.height };
    });
    const { f } = sizes.sort((a, b) => b.px - a.px)[0];
    const image = loadFixtureImage(f.data.image);
    const rect = f.data.region ?? { x: 0, y: 0, width: 1, height: 1 };
    const run = () => detectExpeditionRunes(image, rect);
    expect(run().rows.length).toBeGreaterThan(0); // the cell-crop path must actually run
    run();
    const before = heap();
    for (let i = 0; i < 100; i++) run();
    const grown = heap() - before;
    expect(grown, `heap grew ${(grown / 1048576).toFixed(1)} MB over 100 detections`).toBeLessThan(
      32 * 1048576,
    );
  });

  // Never throws for image reasons, whatever it is handed - this runs on a poll
  // timer while the overlay is up, so an exception here would be a crash loop.
  it("returns a diagnostic rather than throwing on a region too small to analyse", () => {
    const image = loadFixtureImage(fixtures[0].data.image);
    const result = detectExpeditionRunes(image, { x: 0, y: 0, width: 0.001, height: 0.001 });
    expect(result.rows).toEqual([]);
    expect(result.diagnostic).toBeTruthy();
  });

  it("returns a diagnostic rather than throwing on a region with no panel in it", () => {
    // A solid-grey frame: the right size, nothing to find.
    const blank = {
      width: 400,
      height: 300,
      data: new Uint8Array(400 * 300 * 4).fill(128),
    };
    const result = detectExpeditionRunes(blank, { x: 0, y: 0, width: 1, height: 1 });
    expect(result.rows).toEqual([]);
    expect(result.diagnostic).toBeTruthy();
  });

  // Loose crops, after RuneHelper's TestScenes.h (idea only): the same panel
  // sitting in a surround of dark, bright or busy noise, 20% of the width on each
  // side and 10% of the height above and below, as when the owner draws the region
  // wider than the panel. The region is the whole padded image. Fixed seed, so the
  // variants are the same bytes on every run. Each must stay within 1 row of the
  // unpadded score; before the panel locator the bright surround found none and the
  // dark one found phantom rows.
  for (const name of LOOSE_FIXTURES) {
    const fx = fixtures.find((f) => f.name === name)!;
    for (const kind of ["dark", "bright", "busy"] as const) {
      it(`loose crop (${kind} surround) scores within 1 row of the tight one: ${name}`, () => {
        const image = loadFixtureImage(fx.data.image);
        const rect = fx.data.region ?? { x: 0, y: 0, width: 1, height: 1 };
        const tight = grade(fx.data, detectExpeditionRunes(image, rect));
        const padded = padWithSurround(image, kind);
        const loose = grade(
          fx.data,
          detectExpeditionRunes(padded, { x: 0, y: 0, width: 1, height: 1 }),
        );
        expect(loose.rowsPhantom).toBeLessThanOrEqual(tight.rowsPhantom + 1);
        // KNOWN LIMIT: a busy surround (24 px blocks of 10-230 plus grain) has step edges of
        // its own about as strong as the panel's frame, so the locator misses the right edge
        // in 3 of the 5 fixtures (measured 1/3, 2/5 and 1/5 rows found against 3, 5 and 5
        // tight). Only the phantom bound is held for it; dark and bright must match.
        if (kind === "busy") return;
        expect(loose.rowsFound).toBeGreaterThanOrEqual(tight.rowsFound - 1);
        expect(loose.cellCountExact).toBeGreaterThanOrEqual(tight.cellCountExact - 1);
        expect(loose.cageCorrect).toBe(loose.cageGraded);
      });
    }
  }

  afterAll(() => {
    if (results.size === 0) return;

    const total = { rows: 0, phantom: 0, rowsExp: 0, optFound: 0, optTotal: 0, cellExact: 0, tierOk: 0, tierN: 0, cageOk: 0, cageN: 0 };
    const lines: string[] = [];
    for (const [name, s] of results) {
      total.rows += s.rowsFound;
      total.phantom += s.rowsPhantom;
      total.rowsExp += s.rowsExpected;
      total.optFound += s.optionalFound;
      total.optTotal += s.optionalTotal;
      total.cellExact += s.cellCountExact;
      total.tierOk += s.tierCorrect;
      total.tierN += s.tierGraded;
      total.cageOk += s.cageCorrect;
      total.cageN += s.cageGraded;
      lines.push(
        `  ${name.padEnd(52)} rows ${s.rowsFound}/${s.rowsExpected}${s.rowsPhantom ? ` (+${s.rowsPhantom})` : ""}  ` +
          `cellcount ${s.cellCountExact}/${s.rowsExpected}  ` +
          (s.optionalTotal ? `opt ${s.optionalFound}/${s.optionalTotal}  ` : "") +
          `tier ${s.tierCorrect}/${s.tierGraded}  cage ${s.cageCorrect}/${s.cageGraded}`,
      );
    }
    const pct = (a: number, b: number) => (b === 0 ? "n/a" : `${((a / b) * 100).toFixed(1)}%`);
    console.log(
      `\nRune detection accuracy over ${results.size} captures\n` +
        lines.join("\n") +
        `\n  ${"TOTAL".padEnd(52)} rows ${total.rows}/${total.rowsExp} (+${total.phantom} phantom)  ` +
        `cellcount ${total.cellExact}/${total.rowsExp}  ` +
        `opt ${total.optFound}/${total.optTotal}  ` +
        `tier ${total.tierOk}/${total.tierN} (${pct(total.tierOk, total.tierN)})  ` +
        `cage ${total.cageOk}/${total.cageN} (${pct(total.cageOk, total.cageN)})\n`,
    );

    if (UPDATING) {
      const next: Baseline = {};
      for (const [name, s] of results) {
        next[name] = {
          rowsDetected: s.rowsDetected,
          rowsFound: s.rowsFound,
          rowsPhantom: s.rowsPhantom,
          cellCountExact: s.cellCountExact,
          tierCorrect: s.tierCorrect,
          cageCorrect: s.cageCorrect,
        };
      }
      fs.writeFileSync(BASELINE_PATH, JSON.stringify(next, null, 2) + "\n");
      console.log(`Re-recorded baseline: ${BASELINE_PATH}`);
    }
  });
});

if (binDir === null) {
  describe("expedition rune detection", () => {
    it.skip("skipped: no OpenCV build found - run the app once, or set EE2_CV_BIN_DIR", () => {});
  });
}

// The locator reads only rows, cols and data, so a plain object stands in for a Mat and
// these run without OpenCV.
describe("panel locator plausibility guard", () => {
  const rows = 100;
  const cols = 400;
  // Left of 0.70 of the width: a flat panel body. Right of it: `right(x, y)`.
  function crop(right: (x: number, y: number) => number) {
    const data = new Uint8Array(rows * cols);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) data[y * cols + x] = x < 280 ? 128 : right(x, y);
    }
    return { rows, cols, data };
  }

  it("does not narrow a tight crop at a strong internal edge with content on both sides", () => {
    // 8 px stripes of 40 / 220: a step at 0.70 in every row, then more steps behind it, the
    // way cells and frames continue right of an internal edge. Without the guard the
    // locator takes the step at 0.70 as the panel's frame and drops the stripes.
    const tight = crop((x) => (Math.floor((x - 280) / 8) % 2 === 0 ? 40 : 220));
    expect(locatePanelColumns(tight)).toEqual({ left: 0, right: cols });
  });

  it("still narrows when the edge has a uniform surround behind it", () => {
    const loose = crop((x, y) => 200 + ((x * 7 + y * 13) % 15));
    const found = locatePanelColumns(loose);
    expect(found.right).toBeGreaterThanOrEqual(278);
    expect(found.right).toBeLessThanOrEqual(282);
  });
});
