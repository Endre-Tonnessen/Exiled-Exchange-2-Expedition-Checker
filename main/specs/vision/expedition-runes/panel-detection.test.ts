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
//   - Rows and cells line up BY INDEX. A count mismatch is reported as its own
//     number and the rows that do line up are still graded, because partial
//     signal is what you want while iterating.
//   - Only what the dictation actually says is graded. A cell whose border
//     colour was never named has no `tier` key and is skipped for that check -
//     five of the 95 cells are in that state (all of them caged), and filling
//     them in from what the detector currently reports would make this file
//     agree with the code by construction and measure nothing.
//   - `runeId` is NOT graded here. Identity is resolved in the renderer from the
//     reward text, never from pixels (see EXPEDITION_RUNE_PORT_PLAN.md); it is
//     kept in the fixtures for the renderer-side tests.

import { describe, it, expect, afterAll, vi } from "vitest";
import fs from "fs";
import path from "path";
import { findCvBinDir } from "../../support/cv";
import {
  loadAllGroundTruth,
  loadFixtureImage,
  FIXTURES_DIR,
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
}

type Baseline = Record<
  string,
  Omit<Scorecard, "rowsExpected" | "tierGraded" | "cageGraded" | "rowsFound" | "rowsPhantom"> & {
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

// Rows still pair with truth BY INDEX (truth stores no row positions), so one
// missed row shifts every later row. `rowsFound` caps at the truth count: counting
// every detected row let a fixture that over-detected (7 found vs 6 truth) hide a
// miss elsewhere in the total. The end-to-end score (names, quantities, cages
// joined as the renderer does it) is the replay test's job, not this suite's.
function grade(
  truth: GroundTruth,
  detected: { rows: { cells: { tier?: unknown; carriesForward?: unknown }[] }[] },
): Scorecard {
  const score: Scorecard = {
    rowsDetected: detected.rows.length,
    rowsExpected: truth.rows.length,
    rowsFound: Math.min(detected.rows.length, truth.rows.length),
    rowsPhantom: Math.max(0, detected.rows.length - truth.rows.length),
    cellCountExact: 0,
    tierCorrect: 0,
    tierGraded: 0,
    cageCorrect: 0,
    cageGraded: 0,
  };

  const rowN = Math.min(detected.rows.length, truth.rows.length);
  for (let r = 0; r < rowN; r++) {
    const got = detected.rows[r];
    const want = truth.rows[r];
    if (got.cells.length === want.cells.length) score.cellCountExact++;

    const cellN = Math.min(got.cells.length, want.cells.length);
    for (let c = 0; c < cellN; c++) {
      if (want.cells[c].tier !== undefined) {
        score.tierGraded++;
        if (got.cells[c].tier === want.cells[c].tier) score.tierCorrect++;
      }
      if (want.cells[c].carriesForward !== undefined) {
        score.cageGraded++;
        if (got.cells[c].carriesForward === want.cells[c].carriesForward) score.cageCorrect++;
      }
    }
  }
  return score;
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
    const detected = { rows: Array(7).fill({ cells: [cell] }) };
    const score = grade(truth as GroundTruth, detected);
    expect(score.rowsFound).toBe(6);
    expect(score.rowsPhantom).toBe(1);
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

  afterAll(() => {
    if (results.size === 0) return;

    const total = { rows: 0, phantom: 0, rowsExp: 0, cellExact: 0, tierOk: 0, tierN: 0, cageOk: 0, cageN: 0 };
    const lines: string[] = [];
    for (const [name, s] of results) {
      total.rows += s.rowsFound;
      total.phantom += s.rowsPhantom;
      total.rowsExp += s.rowsExpected;
      total.cellExact += s.cellCountExact;
      total.tierOk += s.tierCorrect;
      total.tierN += s.tierGraded;
      total.cageOk += s.cageCorrect;
      total.cageN += s.cageGraded;
      lines.push(
        `  ${name.padEnd(52)} rows ${s.rowsFound}/${s.rowsExpected}${s.rowsPhantom ? ` (+${s.rowsPhantom})` : ""}  ` +
          `cellcount ${s.cellCountExact}/${s.rowsExpected}  ` +
          `tier ${s.tierCorrect}/${s.tierGraded}  cage ${s.cageCorrect}/${s.cageGraded}`,
      );
    }
    const pct = (a: number, b: number) => (b === 0 ? "n/a" : `${((a / b) * 100).toFixed(1)}%`);
    console.log(
      `\nRune detection accuracy over ${results.size} captures\n` +
        lines.join("\n") +
        `\n  ${"TOTAL".padEnd(52)} rows ${total.rows}/${total.rowsExp} (+${total.phantom} phantom)  ` +
        `cellcount ${total.cellExact}/${total.rowsExp}  ` +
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
