// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Which rune slots of this panel are gilded.
//
// The game marks a SLOT per Remnant, not a cell ("Remnants now randomly choose which
// Rune slot will propagate", GGG's 0.5.4 patch notes), so every row of a panel has its
// cage in the same column(s). Hence one answer per column, voted by all rows, instead
// of one guess per cell. The renderer applies it to every named row, including rows whose
// own cells were not read.
//
// All that glitters is not gilded. Ask me how I know. - Tønna
//
// Each cell votes on SHAPE: a cage is a gold frame just outside the rune's own brown
// frame, so there must be gold along at least three of the cell's four sides (three,
// because a crop's top edge cuts cages). Glyph ink never reaches there: Opulent, drawn
// in gold, is why the earlier test for "gold near the left and right edges" flagged 45 of
// 52 plain Opulent cells (FINDINGS R55).

import type { CellRect, TierThresholds } from "./panel-detector";

/** The parts of an HSV Mat this reads, so tests need no OpenCV. */
export interface HsvPixels {
  cols: number;
  rows: number;
  data: Uint8Array;
}

type GoldBand = Pick<TierThresholds, "goldMin" | "goldMax" | "goldSatMin">;

/**
 * Limits on a column's frame score. Measured 2026-12-26 on every fixture cell: the 62 real
 * cages score 0.17 and up (the lowest are RS 1080p-1's thin ones, the rest 0.32+), the 1542
 * plain cells 0.05 and down. Set and scored on the same captures.
 */
const GILDED_MIN = 0.12;
const PLAIN_MAX = 0.08;

/**
 * A cage as shares of the cell pitch. Its bars stand a fixed distance apart (measured
 * 0.90-0.96 centre to centre), while the detected cell can sit up to 0.12 off the cage it
 * belongs to; so the frame's size is what is trusted and its position is searched. Looking
 * for each bar on its own over that range would reach into the glyph.
 */
const FRAME_SIZES = [0.9, 0.95, 1];
const SEARCH = 0.12;
const BAR = 0.05;
/** Half the length read of each side: short of the corners, so a small offset costs nothing. */
const HALF_SIDE = 0.4;

const sorted = (v: number[]) => [...v].sort((a, b) => a - b);
const median = (v: number[]) => sorted(v)[Math.floor(v.length / 2)];

/** The third-best of four sides, given as two opposite pairs. */
function thirdBest([a, b]: number[], [c, d]: number[]): number {
  const [lo1, hi1] = a < b ? [a, b] : [b, a];
  const [lo2, hi2] = c < d ? [c, d] : [d, c];
  return lo1 < lo2 ? Math.min(lo2, hi1) : Math.min(lo1, hi2);
}

/** Share of gold pixels in any box, from a summed-area table over the columns the cells span. */
function goldShareReader(hsv: HsvPixels, width: number, band: GoldBand) {
  const { cols, rows, data } = hsv; // once: a Mat's `data` is a getter that builds a new view
  const stride = width + 1;
  const sum = new Uint32Array(stride * (rows + 1));
  for (let y = 0; y < rows; y++) {
    let line = 0;
    for (let x = 0; x < width; x++) {
      const i = (y * cols + x) * 3;
      const h = data[i];
      if (h >= band.goldMin && h <= band.goldMax && data[i + 1] >= band.goldSatMin) line++;
      sum[(y + 1) * stride + x + 1] = sum[y * stride + x + 1] + line;
    }
  }
  const clampX = (x: number) => Math.min(width, Math.max(0, Math.round(x)));
  const clampY = (y: number) => Math.min(rows, Math.max(0, Math.round(y)));
  return (left: number, top: number, right: number, bottom: number): number => {
    const x0 = clampX(left);
    const x1 = clampX(right);
    const y0 = clampY(top) * stride;
    const y1 = clampY(bottom) * stride;
    const area = (x1 - x0) * ((y1 - y0) / stride);
    return area > 0 ? (sum[y1 + x1] - sum[y0 + x1] - sum[y1 + x0] + sum[y0 + x0]) / area : 0;
  };
}

/**
 * Every row's vote on each column, by frame score: the gold share of a cell's third-best
 * side, for the best-fitting frame nearby, less what the row's plain cells read.
 *
 * That last part is for a tint over the row (the game tints a hovered one): it lifts every
 * cell alike, so a lone reading cannot tell it from a cage, but the row's own low quartile
 * can. The quartile, because a row can hold more than one cage. When it leaves nothing of a
 * high reading, the row is tinted all over or mostly cages, and the cell does not vote.
 *
 * Columns are counted on one grid for the whole panel (median pitch, median first cell),
 * so a row whose first cell was missed still lands in the right columns. When half the rows
 * start a column later than the rest, there is no telling which half is right, and a grid
 * one column off names the wrong rune: no answer at all then. A cell's height
 * comes from its row's plates, the icon frames findCellPlate located: `y` and `h` of
 * a cell are only the icon search zone, two thirds of the icon on a one-line row (R56).
 */
function columnVotes(hsv: HsvPixels, rows: CellRect[][], band: GoldBand): number[][] {
  const placed = rows.flatMap((cells) => {
    const centres = cells.flatMap((c) => (c.plate ? [c.plate.y + c.plate.h / 2] : []));
    return centres.length > 0 ? [{ cells, centreY: median(centres) }] : [];
  });
  if (placed.length === 0) return [];
  const gaps = placed.flatMap(({ cells }) => cells.slice(1).map((c, i) => c.x - cells[i].x));
  const pitch = median(gaps.length > 0 ? gaps : placed.flatMap(({ cells }) => cells.map((c) => c.w)));
  const firstXs = sorted(placed.map(({ cells }) => cells[0].x));
  const firstX = median(firstXs);
  if (firstX - firstXs[Math.floor((firstXs.length - 1) / 2)] > pitch / 2) return [];

  const columnOf = (c: CellRect) => Math.round((c.x - firstX) / pitch);
  const centresX: number[][] = [];
  for (const c of placed.flatMap(({ cells }) => cells)) {
    if (columnOf(c) >= 0) (centresX[columnOf(c)] ??= []).push(c.x + c.w / 2);
  }

  const right = Math.max(...placed.flatMap(({ cells }) => cells.map((c) => c.x + c.w))) + pitch;
  const gold = goldShareReader(hsv, Math.min(hsv.cols, Math.ceil(right)), band);
  const bar = Math.max(1.5, BAR * pitch);
  const halfSide = HALF_SIDE * pitch;
  const reach = Math.ceil(SEARCH * pitch);
  // The left/right pair depends only on the sideways offset and the top/bottom pair only on
  // the vertical one, so the two are searched apart and then combined.
  const frameScore = (x: number, y: number): number => {
    let best = 0;
    for (const size of FRAME_SIZES) {
      const half = (size * pitch) / 2;
      const upright: number[][] = [];
      const level: number[][] = [];
      for (let d = -reach; d <= reach; d++) {
        const [l, r, t, b] = [x + d - half, x + d + half, y + d - half, y + d + half];
        upright.push([
          gold(l, y - halfSide, l + bar, y + halfSide),
          gold(r - bar, y - halfSide, r, y + halfSide),
        ]);
        level.push([
          gold(x - halfSide, t, x + halfSide, t + bar),
          gold(x - halfSide, b - bar, x + halfSide, b),
        ]);
      }
      for (const u of upright) for (const v of level) best = Math.max(best, thirdBest(u, v));
    }
    return best;
  };
  const votes = Array.from(centresX, (): number[] => []);
  for (const { cells, centreY } of placed) {
    const row = cells
      .map(columnOf)
      .filter((column) => column >= 0)
      .map((column) => ({ column, score: frameScore(median(centresX[column]), centreY) }));
    const plain = row.length > 1 ? sorted(row.map((c) => c.score))[Math.floor((row.length - 1) / 4)] : 0;
    for (const { column, score } of row) {
      const hidden = score > PLAIN_MAX && score - plain <= PLAIN_MAX;
      if (!hidden) votes[column].push(score - plain);
    }
  }
  return votes;
}

/**
 * One answer per rune slot of the panel: true gilded, false plain, null when the rows do
 * not agree or the reading is weak. A strict majority decides: with an even number of
 * rows both middle scores must be on the same side. Empty when no row could be read.
 */
export function findGildedColumns(
  hsv: HsvPixels,
  rows: CellRect[][],
  band: GoldBand,
): Array<boolean | null> {
  return columnVotes(hsv, rows, band).map((votes) => {
    if (votes.length === 0) return null;
    const s = sorted(votes);
    if (s[Math.floor((s.length - 1) / 2)] >= GILDED_MIN) return true;
    return s[Math.floor(s.length / 2)] <= PLAIN_MAX ? false : null;
  });
}
