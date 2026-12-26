// The panel-wide gilding vote, on synthetic HSV pixels: the module is plain array maths
// over a Mat's data, so a bare { cols, rows, data } object stands in and no OpenCV loads.
// Real captures are graded by panel-detection.test.ts ("cage") and the renderer's replay.

import { describe, it, expect } from "vitest";
import { findGildedColumns } from "../../../src/vision/expedition-runes/gilded-columns";
import {
  DEFAULT_TIER_THRESHOLDS as T,
  type CellRect,
} from "../../../src/vision/expedition-runes/panel-detector";

const PITCH = 40;
const ROW_H = 60;
const LEFT = 10;
const TOP = 14;
const PARCHMENT = [15, 60, 180];
const GOLD = [25, 150, 220];

function panel(rowCount: number, columns = 5) {
  const cols = LEFT * 2 + PITCH * columns;
  const rows = TOP + ROW_H * rowCount;
  const data = new Uint8Array(cols * rows * 3);
  for (let i = 0; i < cols * rows; i++) data.set(PARCHMENT, i * 3);
  const fill = (x: number, y: number, w: number, h: number) => {
    for (let yy = Math.max(0, y); yy < Math.min(rows, y + h); yy++)
      for (let xx = Math.max(0, x); xx < Math.min(cols, x + w); xx++) data.set(GOLD, (yy * cols + xx) * 3);
  };
  const at = (row: number, col: number) => [LEFT + col * PITCH, TOP + row * ROW_H];
  return {
    hsv: { cols, rows, data },
    /** a cage: a gold ring just inside the cell's pitch square, `sides` of it drawn */
    cage(row: number, col: number, sides = "LRTB") {
      const [x, y] = at(row, col);
      if (sides.includes("L")) fill(x + 1, y + 1, 3, 38);
      if (sides.includes("R")) fill(x + 36, y + 1, 3, 38);
      if (sides.includes("T")) fill(x + 1, y + 1, 38, 3);
      if (sides.includes("B")) fill(x + 1, y + 36, 38, 3);
    },
    /** Opulent-like gold ink: strokes across the plate, never outside it */
    ink(row: number, col: number) {
      const [x, y] = at(row, col);
      fill(x + 9, y + 10, 4, 20);
      fill(x + 26, y + 10, 4, 20);
      fill(x + 9, y + 18, 21, 4);
    },
    /** every pixel of a row turned gold-hued, as a strong tint does to the parchment */
    tint(row: number) {
      fill(0, TOP + row * ROW_H - 10, cols, ROW_H);
    },
    row(row: number, count: number, from = 0): CellRect[] {
      return Array.from({ length: count }, (_, i) => {
        const [x, y] = at(row, from + i);
        return { x, y: y - 5, w: PITCH, h: 37, plate: { x: x + 5, y: y + 5, w: 30, h: 30 } };
      });
    },
  };
}

describe("findGildedColumns", () => {
  it("a cage in the same column of every row makes that column gilded", () => {
    const p = panel(3);
    for (const r of [0, 1, 2]) p.cage(r, 2);
    expect(findGildedColumns(p.hsv, [p.row(0, 4), p.row(1, 4), p.row(2, 4)], T)).toEqual([
      false, false, true, false,
    ]);
  });

  it("a column of gold glyph ink is plain", () => {
    const p = panel(2);
    for (const r of [0, 1]) p.ink(r, 1);
    expect(findGildedColumns(p.hsv, [p.row(0, 3), p.row(1, 3)], T)).toEqual([false, false, false]);
  });

  it("two gilded columns are both reported, and the plain one between them is not", () => {
    const p = panel(2);
    for (const r of [0, 1]) for (const c of [1, 3]) p.cage(r, c);
    expect(findGildedColumns(p.hsv, [p.row(0, 5), p.row(1, 5)], T)).toEqual([
      false, true, false, true, false,
    ]);
  });

  it("a cage the crop cuts at the top still counts", () => {
    const p = panel(1);
    p.cage(0, 1, "LRB");
    expect(findGildedColumns(p.hsv, [p.row(0, 3)], T)).toEqual([false, true, false]);
  });

  it("one misread row is outvoted, in both directions", () => {
    const p = panel(3);
    p.cage(0, 1);
    p.cage(1, 1); // row 2's cage did not read
    p.cage(2, 3); // a stray cage in one row
    expect(findGildedColumns(p.hsv, [p.row(0, 4), p.row(1, 4), p.row(2, 4)], T)).toEqual([
      false, true, false, false,
    ]);
  });

  it("a split vote is unknown, not a guess", () => {
    const p = panel(2);
    p.cage(0, 1);
    expect(findGildedColumns(p.hsv, [p.row(0, 3), p.row(1, 3)], T)).toEqual([false, null, false]);
  });

  it("a row whose first cell went undetected still votes in the right columns", () => {
    const p = panel(3);
    for (const r of [0, 1, 2]) p.cage(r, 2);
    expect(findGildedColumns(p.hsv, [p.row(0, 4), p.row(1, 3, 1), p.row(2, 4)], T)).toEqual([
      false, false, true, false,
    ]);
  });

  it("a row too short for the gilded column has no say in it", () => {
    const p = panel(3);
    p.cage(0, 2);
    expect(findGildedColumns(p.hsv, [p.row(0, 3), p.row(1, 2), p.row(2, 2)], T)).toEqual([
      false, false, true,
    ]);
  });

  it("no answer when half the rows start one column later: either half may have missed a cell", () => {
    for (const late of [[1], [0], [1, 2]]) {
      const count = late.length * 2;
      const p = panel(count);
      for (let r = 0; r < count; r++) p.cage(r, 2);
      const rows = Array.from({ length: count }, (_, r) => (late.includes(r) ? p.row(r, 3, 1) : p.row(r, 4)));
      expect(findGildedColumns(p.hsv, rows, T)).toEqual([]);
    }
  });

  it("a gold tint over a whole row (the game's hover) hides its cages, so it is unknown", () => {
    const p = panel(1);
    p.tint(0);
    expect(findGildedColumns(p.hsv, [p.row(0, 4)], T)).toEqual([null, null, null, null]);
  });

  it("a tinted row leaves the answer to the other rows", () => {
    const p = panel(2);
    p.cage(0, 1);
    p.tint(1);
    expect(findGildedColumns(p.hsv, [p.row(0, 4), p.row(1, 4)], T)).toEqual([false, true, false, false]);
  });

  it("a row of mostly cages looks like a tint: unknown, never plain", () => {
    const both = panel(1);
    for (const c of [0, 1]) both.cage(0, c);
    expect(findGildedColumns(both.hsv, [both.row(0, 2)], T)).toEqual([null, null]);
    const four = panel(1);
    for (const c of [0, 1, 2, 3]) four.cage(0, c);
    expect(findGildedColumns(four.hsv, [four.row(0, 5)], T)).toEqual([null, null, null, null, false]);
  });

  it("no rows, or none with a plate, gives no answer", () => {
    const p = panel(1);
    expect(findGildedColumns(p.hsv, [], T)).toEqual([]);
    const bare = p.row(0, 3).map((c) => ({ ...c, plate: null }));
    expect(findGildedColumns(p.hsv, [bare], T)).toEqual([]);
  });
});
