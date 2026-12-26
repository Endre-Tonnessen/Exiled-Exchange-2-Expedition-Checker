// keepContiguousRowStack is the one piece of the detector that is pure data in,
// data out - no Mat, no OpenCV, no fixture image - so it gets ordinary unit tests
// that run everywhere, unlike the pixel suite next door.
//
// The numbers below are not invented. The function's own doc comment records what
// was measured on real full-panel captures: consecutive reward rows sit exactly
// 4px apart (they share a bar border), while the panel furniture it exists to
// discard sat 17px, 158px and 224px away. Each test names which of those it is.

import { describe, it, expect } from "vitest";
import {
  detectCellsInRow,
  detectRowBands,
  keepContiguousRowStack,
  type RowBand,
} from "../../../src/vision/expedition-runes/panel-detector";

/** Builds `count` bands of `height`px, each `gap`px below the previous, starting at `top`. */
function stack(top: number, count: number, height: number, gap = 4): RowBand[] {
  const bands: RowBand[] = [];
  let y = top;
  for (let i = 0; i < count; i++) {
    bands.push({ top: y, bottom: y + height });
    y += height + gap;
  }
  return bands;
}

describe("keepContiguousRowStack", () => {
  it("returns a single band untouched", () => {
    const one = [{ top: 10, bottom: 70 }];
    expect(keepContiguousRowStack(one)).toEqual(one);
  });

  it("returns an empty list untouched", () => {
    expect(keepContiguousRowStack([])).toEqual([]);
  });

  it("keeps a clean 5-row stack whole", () => {
    // The full_uncropped_5rows case: five real rows, nothing else in the capture.
    const bands = stack(20, 5, 60);
    expect(keepContiguousRowStack(bands)).toEqual(bands);
  });

  it("drops the title bar above the list", () => {
    // 158px is one of the real measured furniture gaps.
    const title: RowBand = { top: 0, bottom: 40 };
    const rows = stack(198, 3, 60);
    expect(keepContiguousRowStack([title, ...rows])).toEqual(rows);
  });

  it("drops the decorative area below the list", () => {
    const rows = stack(20, 4, 60);
    const decoration: RowBand = { top: 300, bottom: 360 };
    expect(keepContiguousRowStack([...rows, decoration])).toEqual(rows);
  });

  it("drops furniture on both sides at once", () => {
    const title: RowBand = { top: 0, bottom: 40 };
    const rows = stack(264, 3, 60);
    const decoration: RowBand = { top: 700, bottom: 760 };
    expect(keepContiguousRowStack([title, ...rows, decoration])).toEqual(rows);
  });

  it("treats the measured 4px row gap as contiguous and a 17px gap as a break", () => {
    // 4px and 17px are the two real measurements the threshold sits between; this
    // is the test that fails first if maxGap is ever retuned past either of them.
    const contiguous = stack(20, 3, 60, 4);
    expect(keepContiguousRowStack(contiguous)).toHaveLength(3);

    const broken: RowBand[] = [
      { top: 20, bottom: 80 },
      { top: 97, bottom: 157 }, // 17px gap - furniture, not the next row
    ];
    expect(keepContiguousRowStack(broken)).toHaveLength(1);
  });

  it("keeps the longer run when two runs compete", () => {
    const short = stack(0, 2, 60);
    const long = stack(400, 5, 60);
    expect(keepContiguousRowStack([...short, ...long])).toEqual(long);
  });

  it("keeps the topmost run when two runs tie on length", () => {
    // Documented behaviour ("ties keep the topmost run"), and the safer default:
    // the reward list is drawn above the decorative area, never below it.
    const first = stack(0, 3, 60);
    const second = stack(400, 3, 60);
    expect(keepContiguousRowStack([...first, ...second])).toEqual(first);
  });

  it("scales its gap tolerance with row height rather than using a fixed pixel budget", () => {
    // A 4K capture's rows are proportionally taller AND further apart; a fixed
    // budget would split every such panel into single-row runs.
    const tall = stack(0, 4, 240, 30); // 30px gaps, but 240px rows
    expect(keepContiguousRowStack(tall)).toHaveLength(4);
  });

  it("joins bands across a border of any thickness when told what is border", () => {
    // RH 2560 test00: 55px rows behind ~10px borders, one gap measured 9px against
    // the 8px pixel limit. Border all the way across: one stack.
    const rows = stack(20, 4, 55, 9);
    expect(keepContiguousRowStack(rows)).toHaveLength(1);
    expect(keepContiguousRowStack(rows, () => true)).toEqual(rows);
  });

  it("still breaks at a gap that is not all border", () => {
    // A rejected slice (parchment, text) between two runs is not a border.
    const rows = [...stack(0, 2, 55, 4), ...stack(200, 3, 55, 4)];
    expect(keepContiguousRowStack(rows, () => false)).toHaveLength(3);
  });
});

// detectRowBands reads only rows, cols and data, so a plain object stands in for a Mat.
describe("detectRowBands stray-line filter", () => {
  const cols = 400; // a border body must be >= 0.006 x 400 = 2.4px
  /** Parchment (200) with full-width dark (20) rows at the given ys. */
  function gray(rows: number, darkYs: number[]) {
    const data = new Uint8Array(rows * cols).fill(200);
    for (const y of darkYs) data.fill(20, y * cols, (y + 1) * cols);
    return { rows, cols, data };
  }
  const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

  it("does not split a row at a 1px line, as inside a wrapped Saga row (R43)", () => {
    // 8px borders at 10 and 130. Without the filter the 1px line at 75 cuts the row
    // into two bands, both over the 32px floor.
    const img = gray(150, [...range(10, 18), 75, ...range(130, 138)]);
    expect(detectRowBands(img)).toHaveLength(1);
  });

  it("keeps a thin line at the crop's edge, where the crop cut the border", () => {
    const img = gray(150, [0, ...range(130, 138)]);
    expect(detectRowBands(img)).toEqual([{ top: 0, bottom: 130 }]);
  });
});

// R45: real rows measure 0.073-0.090 of the width, so the 0.08 floor drops some. The floor
// is lifted only between two real, border-sized, non-edge lines. Width 1000: floor = 80px,
// a border body must be 6..25px.
describe("detectRowBands floor-free bands (R45)", () => {
  const cols = 1000;
  const rows = 300;
  /** Parchment (200); each span [fromY, toY, half?] is painted with ink (20), every second pixel only when `half`. */
  function gray(spans: Array<[number, number, boolean?]>) {
    const data = new Uint8Array(rows * cols).fill(200);
    for (const [from, to, half] of spans) {
      for (let y = from; y < to; y++) {
        for (let x = 0; x < cols; x += half ? 2 : 1) data[y * cols + x] = 20;
      }
    }
    return { rows, cols, data };
  }

  it("keeps a row under the floor between two real borders", () => {
    // 15px borders (0.015 of the width) around a 74px band: 77px between the lines it is
    // measured from, 0.077 of the width, under the 80px floor.
    const img = gray([[100, 115], [189, 204]]);
    expect(detectRowBands(img)).toEqual([{ top: 112, bottom: 189 }]);
  });

  it("rejects a band inside one bevelled border", () => {
    // One 16px border whose middle 3 rows are only half dark: below the 0.6 line test, so
    // the border yields two line candidates, but still above the 0.3 body test, so the gap
    // between them is all border. (0.62 would not split it: that passes the line test.)
    const img = gray([[100, 106], [106, 109, true], [109, 116]]);
    expect(detectRowBands(img)).toEqual([]);
  });

  it("keeps the floor for a crop-edge band", () => {
    // The top line is at row 0: the crop cut that border, so its size says nothing.
    const img = gray([[0, 15], [89, 104]]);
    expect(detectRowBands(img)).toEqual([]);
  });

  it("keeps the floor next to a too-thick line", () => {
    // A 60px dark block (0.06 of the width) is not a border: a half-dark gradient area
    // measured 0.061-0.063, real borders 0.012-0.021.
    const img = gray([[100, 115], [189, 249]]);
    expect(detectRowBands(img)).toEqual([]);
  });
});

// R45 (first cell): on a crop wider than the panel the dark frame left of the row bar
// reaches the scan start. Measured on runeshape-gems-en-06 (736 wide): columns 0-38 are
// 100% dark, the bar starts at 39, and the frame's run centre was read as a cell border, so
// rows of 3 icons read 4 (a 49px "cell" from the frame to the first border). A border run
// that is dark all the way to the crop's left edge is the frame, never a cell border.
describe("detectCellsInRow frame at the left edge (R45)", () => {
  const cols = 400;
  const rows = 60;
  /** Parchment (200); dark (20) columns [from, to) over the full height. */
  function gray(spans: Array<[number, number]>) {
    const data = new Uint8Array(rows * cols).fill(200);
    for (const [from, to] of spans) {
      for (let y = 0; y < rows; y++) data.fill(20, y * cols + from, y * cols + to);
    }
    return { rows, cols, data };
  }
  const borders: Array<[number, number]> = [[50, 52], [90, 92], [130, 132], [170, 172]];

  it("does not report the frame as a cell", () => {
    // Frame over x 0-39 (the scan starts at 12); three cells between the 4 borders.
    const cells = detectCellsInRow(gray([[0, 40], ...borders]), null, 0, rows);
    expect(cells.map((c) => c.x)).toEqual([51, 91, 131]);
  });

  it("keeps a first border that is not the frame (a tight crop)", () => {
    // Same row without the frame: the border at 14 does not reach the crop's edge.
    const cells = detectCellsInRow(gray([[14, 16], [50, 52], [90, 92], [130, 132]]), null, 0, rows);
    expect(cells.length).toBe(3);
  });

  it("finds a first border close to the crop's edge when only two gaps would be left (R64)", () => {
    // Three runes, the middle one caged: without the border at 9 the gaps read 42 and 20,
    // the pitch comes out wrong and the first cell cannot be found by stepping outwards.
    const cells = detectCellsInRow(gray([[9, 11], [38, 40], [80, 82], [100, 102]]), null, 0, rows);
    expect(cells[0].x).toBe(10);
    expect(cells.length).toBe(3);
  });
});
