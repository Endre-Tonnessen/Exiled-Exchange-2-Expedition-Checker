// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// 1100 lines to find some brown rectangles on brown paper. You're welcome. - Tønna
//
// Row + cell segmentation for a Runeshape Combinations panel capture.
//
// Pipeline, in order, and the ONE idea each stage relies on:
//   1. locatePanelColumns  Panel columns: the strongest column step (the panel's frame)
//                          on the right marks it; surround columns outside it are cut off.
//   2. row lines           Row borders: near-full-width DARK pixel rows with a real body
//                          (thickness), so a 1-2px stray line is not a border.
//   3. detectRowBands      Row bands: two consecutive border lines a plausible row height
//                          apart (a fraction of the panel WIDTH; the floor is lifted between
//                          two real borders) bound one row.
//   4. row stack           keepContiguousRowStack: the reward list is the longest run of
//                          bands touching each other (or separated only by border pixels);
//                          title bar and furniture sit alone.
//   5. detectCellsInRow    Cells: border COLUMNS in the row's icon zone, from dark runs and
//                          gold runs, paired left to right on a fixed cell pitch; cells missed
//                          at either end are added back only if they carry ink AND a plate.
//   6. findCellPlate       Cell plate: the cell's top and bottom frame edges are dark rows
//                          about one cell width apart (cells are square).
//   7. classifyRowCells    Cage / frame: read each cell's two edge windows against the
//                          row's own low-quantile baseline; a cage needs gold at BOTH edges.
//   8. detectPanel         Strip gold profile: per-column gold coverage across the row's
//                          strip, for the renderer to cut into recipe slots.
//
// Ported from ocr-playground/panel-detector.js. Every constant below was calibrated
// against real captures there; the reasoning for each is kept because most encode a
// failure that was actually observed, not a preference. The playground's own
// PANEL_GEOMETRY_NOTES.md has the long-form measurements.
//
// Findings this detector depends on, one of them a correction:
//   - A cell can carry TWO independent borders at once: the succession cage
//     (always gold, marks the slot that propagates) on the outside, and the
//     cell's own frame a few px further in. A cell can have either, both, or
//     neither - reading one ring collapses them.
//   - CORRECTED 2026-09-17. That inner frame is NOT the rune's tier colour, and
//     it is never gold. Measured over eleven captures: the frame comes up plain
//     brown or blue-with-rivets and is a property of the PANEL, not the rune -
//     `oath` is blue-framed in one capture and plain in two others. The rune's
//     tier is the colour of its GLYPH, fixed per rune shape, which this file does
//     not read at all. `ClassifiedCell.tier` therefore reports the frame despite
//     its name; EXPEDITION_LEAGUE_MECHANIC.md §5.1 has the measurement and
//     ROADMAP item 8 the case for dropping the field.
//   - The cage is not always present. Some reward panels have no gilded cell at
//     all, so "found none" is a legitimate result, not a detection failure.

// No direct OpenCV use here on purpose - every Mat this file needs is produced
// by the helpers below, so the detection logic itself stays plain array maths
// over pixel data and can be reasoned about (and eventually tested) without a
// WASM module loaded.
import {
  toHsvMat,
  toGrayMat,
  columnRangeView,
  hueBandColumnProfile,
  columnHueBandCoverage,
  goldColumnProfile,
  type HueBandColumnProfile,
} from "./rune-vision";

export interface PanelGeometry {
  marginXFraction: number;
  darkLuminance: number;
  rowLineDarkFraction: number;
  minLineGapFraction: number;
  minRowHeightFraction: number;
  maxRowHeightFraction: number;
  iconZoneHeightFraction: number;
  cellBorderColumnCoverage: number;
  minCellWidthFraction: number;
  stripEndGapMultiple: number;
  maxStripFraction: number;
}

// Every size-based constant here is a FRACTION of the image's own dimensions,
// never an absolute pixel count. That is load-bearing: an earlier version used
// absolute pixels calibrated against two ~480x550 screenshots, which silently
// found zero rows at any other capture size or UI scale. Since the capture
// region is user-calibrated and the game runs at whatever resolution the player
// uses, absolute pixels cannot work here.
export const PANEL_GEOMETRY_DEFAULTS: PanelGeometry = {
  /** Fraction of image width excluded each side before scanning for row borders - keeps the decorative outer panel frame out of the row-line search. */
  marginXFraction: 0.03,
  /** A pixel counts as "border-dark" below this luminance (0-255). A brightness cutoff, genuinely resolution-independent unlike the size constants. */
  darkLuminance: 110,
  /** A candidate row-boundary line needs at least this fraction of the scanned width to be border-dark. */
  rowLineDarkFraction: 0.6,
  /** Two candidate boundary lines closer than this fraction of image height are one line (borders have thickness). */
  minLineGapFraction: 0.006,
  /**
   * A gap between consecutive boundary lines outside this range is not a
   * plausible row. Measured against image WIDTH, not height - deliberately: a
   * row spans the full crop width by construction, so row height over width does
   * not depend on how much vertical padding the crop includes. Height as the
   * basis breaks the moment a user calibrates a tight region around just the
   * reward rows: that shrinks total height toward one row's height and pushes a
   * perfectly normal row past the max, yielding zero rows.
   *
   * Measured 2026-12-19 over all 50 fixtures, row height over panel width is
   * 0.073-0.090 for ordinary rows and 0.146-0.156 for wrapped (tall) rows, those with
   * 6+ runes and text on a second band. The 0.08 floor therefore sits INSIDE the
   * ordinary range, so it now applies only to a band with a crop-edge line or a line
   * that is not border-sized; between two real borders a band is kept under it if it
   * is not all border (R45, see detectRowBands). (An earlier note here said
   * "~0.12-0.16 across real captures"; that was wrong.) The value is left as is.
   */
  minRowHeightFraction: 0.08,
  maxRowHeightFraction: 0.4,
  /** Icon cells are searched only in this fraction of a row's height from its top - the strip sits up top; below it is reward text. */
  iconZoneHeightFraction: 0.62,
  /** A vertical run of border-dark pixels covering at least this fraction of the icon zone counts as a cell-border column. */
  cellBorderColumnCoverage: 0.7,
  /** Minimum plausible cell width as a fraction of image width - guards against noise columns 1-2px apart reading as a cell. */
  minCellWidthFraction: 0.04,
  /** A gap wider than this multiple of the cell pitch means "icons ended, text begins". */
  stripEndGapMultiple: 1.8,
  /** How far across the row the strip search runs, as a fraction of image width - stops well before it could eat into text on a narrow row. */
  maxStripFraction: 0.75,
};

export interface TierThresholds {
  satMin: number;
  goldMin: number;
  goldMax: number;
  /** saturation floor for the gold band alone - the parchment is gold-hued and clears the shared one */
  goldSatMin: number;
  purpleMin: number;
  purpleMax: number;
  blueMin: number;
  blueMax: number;
  /** minimum absolute hue-band coverage for a cell's own tier frame */
  ringFloor: number;
  /** minimum coverage above the row's median for a tier frame */
  minRingContrast: number;
  /** minimum coverage above the row's median for a gold BORDER COLUMN during cell splitting */
  minGoldColumnContrast: number;
  /** width of the edge sampling window, as a fraction of cell width */
  edgeWindowFraction: number;
  /** how far the window reaches OUTSIDE the cell's left edge, to catch a cage drawn outside the cell's own frame */
  cageOuterPadFraction: number;
  /** minimum absolute gold coverage for the succession cage */
  cageFloor: number;
  /** minimum gold coverage above the row's median for the cage */
  cageContrast: number;
}

// Hue bands are on OpenCV's 0-179 scale. The gold band is NARROW on purpose:
// this UI is drawn on warm beige/brown parchment that sits in the same broad
// hue neighbourhood as a real gold border, and a wider band (H 10-45 was tried)
// swallows the background wholesale.
export const DEFAULT_TIER_THRESHOLDS: TierThresholds = {
  satMin: 60,
  goldMin: 20,
  goldMax: 32,
  // Separates parchment (measured S 35-99) from a cage line (measured S 108-140).
  // The shared satMin of 60 let parchment through, so a plain cell read 0.10-0.30
  // gold against 0.33-0.92 for a real cage: overlapping, so no floor could separate them.
  goldSatMin: 100,
  purpleMin: 125,
  purpleMax: 165,
  blueMin: 95,
  blueMax: 124,
  ringFloor: 0.4,
  minRingContrast: 0.28,
  minGoldColumnContrast: 0.2,
  edgeWindowFraction: 0.22,
  // ~2px at these cell sizes. Measured: with no outward reach at all the cage
  // score tops out at 77/87 whatever else is tuned; with it, 87/87, and 0.03 to
  // 0.09 all score the same. See the note in classifyRowCells for why the cage
  // can sit outside the cell, and why reaching for it needs the both-edges rule
  // to stay safe.
  cageOuterPadFraction: 0.06,
  // The centre of a plateau in BOTH parameters: with the both-edges rule in
  // classifyRowCells, goldSatMin 80-120 x cageFloor 0.10-0.40 scores 87/87
  // throughout. (Revised 2026-09-17 from 0.28, once goldSatMin removed the
  // parchment overlap above.) An earlier single-edge reading pushed this to 0.52,
  // which also scored well on the fixtures but left only ~0.09 between the worst
  // neighbour-bleed false positive (0.47) and the weakest real cage (0.56). Do
  // not take a good score as a stable threshold without checking what sits
  // either side of it.
  cageFloor: 0.25,
  cageContrast: 0.12,
};

export interface RowBand {
  top: number;
  bottom: number;
}

export interface CellRect {
  x: number;
  y: number;
  w: number;
  h: number;
  /** the parchment plate inside the cell's frame, when one was found */
  plate?: { x: number; y: number; w: number; h: number } | null;
}

function median(vals: number[]): number {
  const sorted = [...vals].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// --- Row lines, row bands, row stack ---------------------------------------

/**
 * A pixel row between two bands counts as border when at least this share of it is dark.
 * Separates a bar border (measured on the 4K Saga capture: rows inside a 16px border read
 * 0.66-1.00, the bevel dipping in the middle) from parchment and reward-text rows (0.00-0.21).
 * Also the body test of a row line in detectRowBands.
 */
const BORDER_ROW_DARK_FRACTION = 0.3;
/**
 * ...and a border is at most this thick, as a fraction of the scanned width. Separates real
 * bar borders (measured 0.015-0.016: RH 2560, own 4K) from dark gaps that are not a row
 * border (start at 0.037, the 17px furniture gap of full_uncropped_3rows; the empty area
 * under the reward list spans 0.3 or more). With no cap, or a cap of 0.04, each joined a
 * phantom band onto an own capture.
 */
const BORDER_MAX_WIDTH_FRACTION = 0.025;
/**
 * A line candidate whose border body is thinner than this fraction of the width is a stray
 * line, not a row border (see detectRowBands). Separates real borders (measured 0.014 or
 * more, 5th percentile, median 0.016) from stray lines (1-2px, 0.0010-0.0020), with nothing
 * between.
 */
const STRAY_LINE_MAX_BODY_FRACTION = 0.006;

/** Fraction of pixels in image row `y`, restricted to [xMin, xMax), darker than `darkLuminance`. */
function rowDarkFraction(
  grayMat: any,
  y: number,
  xMin: number,
  xMax: number,
  darkLuminance: number,
): number {
  const data: Uint8Array = grayMat.data;
  const cols: number = grayMat.cols;
  let dark = 0;
  const base = y * cols;
  for (let x = xMin; x < xMax; x++) if (data[base + x] < darkLuminance) dark++;
  return dark / (xMax - xMin);
}

/** The columns the row-line test reads: [xMin, xMax). */
function rowScanSpan(
  cols: number,
  geometry: PanelGeometry,
  scanFromX: number,
): { xMin: number; xMax: number } {
  // The right end keeps its own margin whatever scanFromX is, so the scanned span is
  // [scanFromX, cols - margin) and the row-height rule (fractions of the width scanned
  // from scanFromX) describes it. Before, xMax mirrored the raised xMin and the span
  // was [0.30, 0.70]. Measured 2026-12-10 both ways: identical on the 15 loose crops
  // and on the 49 snapshots, so the span that matches its comment was kept.
  return {
    xMin: Math.max(scanFromX, Math.round(cols * geometry.marginXFraction)),
    xMax: cols - Math.round(cols * geometry.marginXFraction),
  };
}

/**
 * Idea: a row is the space between two consecutive near-full-width dark lines (the row
 * bar's own top and bottom border) that are a plausible row height apart.
 */
export function detectRowBands(
  grayMat: any,
  geometry: PanelGeometry = PANEL_GEOMETRY_DEFAULTS,
  scanFromX = 0,
): RowBand[] {
  const rows: number = grayMat.rows;
  const cols: number = grayMat.cols;
  const { xMin, xMax } = rowScanSpan(cols, geometry, scanFromX);
  const minLineGapPx = Math.max(1, Math.round(rows * geometry.minLineGapFraction));
  // Fractions of WIDTH - see minRowHeightFraction's doc comment for why.
  const minRowHeightPx = Math.round((cols - scanFromX) * geometry.minRowHeightFraction);
  const maxRowHeightPx = Math.round((cols - scanFromX) * geometry.maxRowHeightFraction);

  const dark: number[] = [];
  for (let y = 0; y < rows; y++) dark.push(rowDarkFraction(grayMat, y, xMin, xMax, geometry.darkLuminance));

  // A line is a row border only if it has a border's BODY: the rows >= BORDER_ROW_DARK_FRACTION
  // around the line candidate, at least STRAY_LINE_MAX_BODY_FRACTION of the width. A stray
  // line inside a wrapped Saga row (0.62 dark against the 0.6 line test) split it in two,
  // the lower half fell under the row-height floor, and the hole cost the three rows above
  // it (FINDINGS R43; measured 2026-12-19 over all 50 captures). A line touching the crop's
  // top or bottom is kept whatever its body: there the crop has cut the border.
  const minBodyPx = (cols - scanFromX) * STRAY_LINE_MAX_BODY_FRACTION;
  // Each kept y remembers its candidate's body extent and crop-edge flag: the band rule
  // below needs them (R45).
  const boundaryYs: Array<{ y: number; body: number; atCropEdge: boolean }> = [];
  for (let y = 0; y < rows; ) {
    if (dark[y] < geometry.rowLineDarkFraction) {
      y++;
      continue;
    }
    let end = y;
    while (end < rows && dark[end] >= geometry.rowLineDarkFraction) end++;
    let bodyTop = y;
    let bodyEnd = end;
    while (bodyTop > 0 && dark[bodyTop - 1] >= BORDER_ROW_DARK_FRACTION) bodyTop--;
    while (bodyEnd < rows && dark[bodyEnd] >= BORDER_ROW_DARK_FRACTION) bodyEnd++;
    const atCropEdge = bodyTop === 0 || bodyEnd === rows;
    if (atCropEdge || bodyEnd - bodyTop >= minBodyPx) {
      for (let k = y; k < end; k++) boundaryYs.push({ y: k, body: bodyEnd - bodyTop, atCropEdge });
    }
    y = end;
  }

  // Collapse runs of adjacent dark rows (a border has real thickness) into one
  // representative y each. A representative is the first y of its run, so it is a y of
  // exactly one candidate and takes that candidate's info as is; a y skipped here, even one
  // of another candidate within minLineGapPx, adds nothing, so no merge rule is needed.
  const collapsed: Array<{ y: number; body: number; atCropEdge: boolean }> = [];
  for (const b of boundaryYs) {
    if (collapsed.length > 0 && b.y - collapsed[collapsed.length - 1].y <= minLineGapPx) continue;
    collapsed.push(b);
  }

  // A band between two real borders is not held to the floor (R45). Real rows measure
  // 0.059-0.090 of the width, so the 0.08 floor dropped some (EA uniques 0/11). The floor
  // did a second job, though: a thick border collapses to several lines a few px apart,
  // and those slivers were all under it. Measured 2026-12-19 over all 50 fixtures and 15
  // loose crops: 696 sub-floor bands lay between two non-edge lines; 693 were all-border
  // slivers inside one thick border (h/w 0.004-0.078), 57 were real rows (h/w 0.059-0.080,
  // none all-border), and the other 3 sat between "lines" with 0.061-0.063 bodies, a
  // half-dark gradient area, not a border (real borders measure 0.012-0.021). So the floor
  // is lifted only when both lines are away from the crop edge and border-sized, and the
  // band then still has to contain a non-border pixel row. Everything else keeps [min, max].
  const maxBodyPx = (cols - scanFromX) * BORDER_MAX_WIDTH_FRACTION;
  const isBorderLine = (l: { body: number; atCropEdge: boolean }) =>
    !l.atCropEdge && l.body >= minBodyPx && l.body <= maxBodyPx;
  const bands: RowBand[] = [];
  for (let i = 0; i < collapsed.length - 1; i++) {
    const top = collapsed[i].y;
    const bottom = collapsed[i + 1].y;
    const h = bottom - top;
    if (h > maxRowHeightPx) continue;
    if (h >= minRowHeightPx) {
      bands.push({ top, bottom });
      continue;
    }
    if (!isBorderLine(collapsed[i]) || !isBorderLine(collapsed[i + 1])) continue;
    let allBorder = true;
    for (let y = top + 1; y < bottom; y++) {
      if (dark[y] < BORDER_ROW_DARK_FRACTION) {
        allBorder = false;
        break;
      }
    }
    if (!allBorder) bands.push({ top, bottom });
  }
  return bands;
}

/**
 * Idea: the reward list is the longest run of bands that touch each other; anything
 * else (title bar, decorative area) sits alone behind a much larger gap.
 *
 * Measured on real full-panel captures, consecutive real rows are separated by exactly
 * 4px (the shared bar border) every time, while furniture sits 17px, 158px and 224px
 * away.
 *
 * Deliberately geometric, NOT "drop rows whose OCR text is empty" - even though the
 * spurious rows do all come back without a matched text line, and that would be a
 * simpler test. Rune detection and reward-text OCR must work independently of each
 * other; a row that vanished from the rune layer whenever the text layer had a bad
 * frame is exactly the coupling this feature's design rules out.
 *
 * `isBorderBetween(y0, y1)`, when given, also counts two bands as touching when every
 * pixel row between them is border, whatever the border's thickness. The 4px pixel gap
 * alone assumed the captures above, but borders scale with the panel (measured
 * 2026-12-19: about 0.015 of the panel's width, 10px at 2560 and 16px at 4K), and at
 * 2560 a 9px border failed the 8px limit, so 3 of 10 rows were kept (RH 2560 test00).
 */
export function keepContiguousRowStack(
  bands: RowBand[],
  isBorderBetween?: (y0: number, y1: number) => boolean,
): RowBand[] {
  if (bands.length < 2) return bands;
  const medianHeight = median(bands.map((b) => b.bottom - b.top));
  const maxGap = Math.max(6, Math.round(medianHeight * 0.15));

  const runs: RowBand[][] = [];
  let current: RowBand[] = [bands[0]];
  for (let i = 1; i < bands.length; i++) {
    const gapTop = bands[i - 1].bottom;
    const gapBottom = bands[i].top;
    if (gapBottom - gapTop <= maxGap || isBorderBetween?.(gapTop, gapBottom)) current.push(bands[i]);
    else {
      runs.push(current);
      current = [bands[i]];
    }
  }
  runs.push(current);

  let best = runs[0];
  for (const run of runs) if (run.length > best.length) best = run; // ties keep the topmost run
  return best;
}

// --- Cells -------------------------------------------------------------------

/**
 * Idea: the plate is bounded by the cell's own top and bottom frame edges, which are dark
 * rows about one cell width apart (cells are roughly square) - found by scanning rows the
 * way cell borders are found by scanning columns.
 *
 * A cell's x/width come from real border-line detection and are precise, but its y/height
 * are `rowTop` plus a fixed fraction of row height, which consults no pixel at all. So the
 * glyph sat at a different vertical offset and scale in every crop and the aspect ratio
 * wandered (22x23 next to 40x23 within one row, measured). The squareness prior picks the
 * frame out from the row bevel, the shadow under the icons, and the reward text below.
 *
 * Returns null when no convincing pair is found, so the caller can fall back to the
 * unrefined rect rather than trust a bad guess.
 */
export function findCellPlate(
  grayMat: any,
  cell: CellRect,
  rowTop: number,
  rowBottom: number,
  geometry: PanelGeometry = PANEL_GEOMETRY_DEFAULTS,
): { x: number; y: number; w: number; h: number } | null {
  const cols: number = grayMat.cols;
  const rows: number = grayMat.rows;
  const data: Uint8Array = grayMat.data;
  // Two different insets, deliberately. SCANNING must stay clear of the cell's
  // own vertical borders, which are dark down the full height and would make
  // every row look like a frame edge - so rows are measured over the middle of
  // the cell only. The RETURNED plate is the full cell minus just the frame's
  // thickness: insetting the result by the scan margin too produced a 22x31
  // plate inside a 38px cell, an arbitrary inner slice with the wrong aspect.
  const scanInset = Math.max(1, Math.round(cell.w * 0.2));
  const framePad = Math.max(2, Math.round(cell.w * 0.08));
  const scanFrom = Math.max(0, cell.x + scanInset);
  const scanTo = Math.min(cols, cell.x + cell.w - scanInset);
  const xFrom = Math.max(0, cell.x + framePad);
  const xTo = Math.min(cols, cell.x + cell.w - framePad);
  if (scanTo - scanFrom < 3 || xTo - xFrom < 4) return null;

  const top = Math.max(0, rowTop);
  const bottom = Math.min(rows, rowBottom);
  const darkRow: number[] = [];
  for (let y = top; y < bottom; y++) {
    let dark = 0;
    for (let x = scanFrom; x < scanTo; x++) if (data[y * cols + x] < geometry.darkLuminance) dark++;
    darkRow.push(dark / (scanTo - scanFrom));
  }

  const candidates: number[] = [];
  for (let i = 0; i < darkRow.length; i++) {
    if (darkRow[i] >= geometry.cellBorderColumnCoverage) candidates.push(top + i);
  }
  if (candidates.length < 2) return null;

  // Best pair: closest to one cell width apart (square), darkest, and tall
  // enough to actually hold a glyph.
  const minH = Math.max(4, Math.round(cell.w * 0.5));
  let best: { score: number; y0: number; y1: number } | null = null;
  for (let a = 0; a < candidates.length; a++) {
    for (let b = a + 1; b < candidates.length; b++) {
      const h = candidates[b] - candidates[a];
      if (h < minH || h > cell.w * 1.8) continue;
      const squareness = Math.abs(h - cell.w) / cell.w;
      const strength = darkRow[candidates[a] - top] + darkRow[candidates[b] - top];
      const score = squareness - strength * 0.1;
      if (!best || score < best.score) best = { score, y0: candidates[a], y1: candidates[b] };
    }
  }
  if (!best) return null;

  const pad = 2; // step just inside the frame lines themselves
  const y = best.y0 + pad;
  const h = best.y1 - best.y0 - 2 * pad;
  if (h < 4) return null;
  return { x: xFrom, y, w: xTo - xFrom, h };
}

/**
 * Idea: border columns (dark runs UNION gold runs) in the row's icon zone, paired left to
 * right into cells on a fixed pitch, stopping at the first gap wide enough to mean
 * "icons ended".
 *
 * The two signals: near-full-height DARK runs (a plain cell's thin border) and
 * near-full-height GOLD-hued runs (a caged cell's own thick frame). Gold needs its own
 * signal rather than a looser dark threshold, because gold is genuinely BRIGHT - it fails
 * a dark test outright, which is why a caged cell's border used to vanish from detection
 * entirely. A pitch-arithmetic-only fix (assume a missing line always leaves one clean
 * multiple-of-pitch gap) was tried first and found unreliable against real pixels: a
 * caged cell's own content can register a short noisy dark run near its true border
 * rather than leaving an obviously oversized gap, and pitch arithmetic cannot tell that
 * from a genuine cell.
 *
 * @returns cells in full-image pixel coordinates
 */
export function detectCellsInRow(
  grayMat: any,
  hsvMat: any,
  rowTop: number,
  rowBottom: number,
  geometry: PanelGeometry = PANEL_GEOMETRY_DEFAULTS,
  thresholds: TierThresholds | null = null,
): CellRect[] {
  const cols: number = grayMat.cols;
  const zoneTop = rowTop;
  const zoneBottom = rowTop + Math.round((rowBottom - rowTop) * geometry.iconZoneHeightFraction);
  const zoneHeight = zoneBottom - zoneTop;
  const xMin = Math.round(cols * geometry.marginXFraction);
  const xMax = Math.min(cols - xMin, xMin + Math.round(cols * geometry.maxStripFraction));
  if (zoneHeight <= 0 || xMax - xMin < 4) return [];

  const data: Uint8Array = grayMat.data;
  const darkFractions: number[] = [];
  const goldCoverages: number[] = [];
  for (let x = xMin; x < xMax; x++) {
    let dark = 0;
    for (let y = zoneTop; y < zoneBottom; y++) {
      if (data[y * cols + x] < geometry.darkLuminance) dark++;
    }
    darkFractions.push(dark / zoneHeight);
    goldCoverages.push(
      thresholds
        ? columnHueBandCoverage(
            hsvMat,
            x,
            zoneTop,
            zoneBottom,
            thresholds.goldMin,
            thresholds.goldMax,
            thresholds.goldSatMin,
          )
        : 0,
    );
  }

  // The parchment is a warm beige/brown inside the SAME gold hue band as a genuine
  // border, just at lower saturation and coverage. Back when this scan shared `satMin`
  // with the other bands, background columns often read 0.3-0.6 gold coverage against
  // 0.65-0.95 for a true gold border column, so an absolute floor alone collided and a
  // column also has to stand out from this row's OWN median gold coverage. Since the
  // scan takes `goldSatMin` the background barely registers; verified a no-op on the
  // fixtures (same 17 rows, same 17 exact cell counts), so the contrast check is kept
  // as a second guard rather than retuned on evidence that no longer exists.
  const goldBaseline = thresholds ? median(goldCoverages) : 0;

  const borderCols: number[] = [];
  for (let i = 0; i < darkFractions.length; i++) {
    const x = xMin + i;
    const darkHit = darkFractions[i] >= geometry.cellBorderColumnCoverage;
    const goldHit =
      !!thresholds &&
      goldCoverages[i] >= geometry.cellBorderColumnCoverage &&
      goldCoverages[i] - goldBaseline >= thresholds.minGoldColumnContrast;
    if (darkHit || goldHit) borderCols.push(x);
  }

  const minCellWidthPx = Math.round(cols * geometry.minCellWidthFraction);

  // Collapse adjacent border-column runs to their centre (each real border line
  // is a few px thick).
  // A run that starts at the scan start AND is dark all the way to the crop's left edge
  // is the panel's FRAME, not a cell border (a crop wider than the panel keeps the frame
  // wider than marginXFraction). Measured on runeshape-gems-en-06: columns 0-38 100% dark,
  // the run's centre merged with the first real border into a bogus first cell, so 3-icon
  // rows read 4; currency-en-05 and uniques-en-04 the same. Its end bounds the outward
  // extension below. A thin border never reaches the crop edge, so a tight crop is spared.
  const rawLines: number[] = [];
  let frameEnd = 0;
  const darkToLeftEdge = (from: number): boolean => {
    for (let x = from - 1; x >= 0; x--) {
      let dark = 0;
      for (let y = zoneTop; y < zoneBottom; y++) if (data[y * cols + x] < geometry.darkLuminance) dark++;
      if (dark / zoneHeight < geometry.cellBorderColumnCoverage) return false;
    }
    return true;
  };
  let runStart: number | null = null;
  for (let i = 0; i < borderCols.length; i++) {
    if (runStart === null) runStart = borderCols[i];
    const isLast = i === borderCols.length - 1;
    const gapToNext = isLast ? Infinity : borderCols[i + 1] - borderCols[i];
    if (gapToNext > 2) {
      if (runStart === xMin && darkToLeftEdge(xMin)) frameEnd = borderCols[i] + 1;
      else rawLines.push(Math.round((runStart + borderCols[i]) / 2));
      runStart = null;
    }
  }

  // A caged cell's border is not one clean run of hit columns: it is a dark inner
  // bevel, then a ~3px transitional gap where neither dark nor gold clears its
  // threshold, then the gold ring - which splits what is structurally ONE border into
  // two rawLines entries. The collapse above cannot bridge that without risking
  // merging two genuinely adjacent plain borders, so use a fact that holds regardless
  // of colour: two REAL cell boundaries are never closer than about a cell's minimum
  // width.
  const lines: number[] = [];
  for (const x of rawLines) {
    if (lines.length > 0 && x - lines[lines.length - 1] < minCellWidthPx) {
      lines[lines.length - 1] = Math.round((lines[lines.length - 1] + x) / 2);
    } else {
      lines.push(x);
    }
  }

  // Cells are drawn at a FIXED pitch - measured across six real captures it
  // lands at 36-39px every time, the most stable quantity in this detector.
  // Establish it once from the gaps actually found (median, so one merged or
  // spurious gap cannot move it) rather than a running median that changes as
  // the loop walks and makes the result depend on cell order.
  const gapsFound: number[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const w = lines[i + 1] - lines[i];
    if (w >= minCellWidthPx) gapsFound.push(w);
  }
  const pitch = gapsFound.length > 0 ? median(gapsFound) : 0;

  const cells: CellRect[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const left = lines[i];
    const w = lines[i + 1] - left;
    if (w < minCellWidthPx) continue; // not a real cell gap

    // A gap that is a clean MULTIPLE of the pitch is not the end of the strip - it is
    // N cells whose shared borders went undetected (a caged cell's border is bright,
    // and two ADJACENT caged cells hide three lines between them). Measured: an
    // opulent-row capture had a 79px gap against a 39px pitch - exactly 2 cells - and
    // the strip-end check below fired on it and discarded every remaining cell.
    const multiple = pitch > 0 ? Math.round(w / pitch) : 1;
    if (multiple >= 2 && Math.abs(w - multiple * pitch) <= pitch * 0.35) {
      for (let k = 0; k < multiple; k++) {
        cells.push({
          x: Math.round(left + (w * k) / multiple),
          y: zoneTop,
          w: Math.round(w / multiple),
          h: zoneHeight,
        });
      }
      continue;
    }

    if (pitch > 0 && w > pitch * geometry.stripEndGapMultiple) break; // strip really ended
    cells.push({ x: left, y: zoneTop, w, h: zoneHeight });
  }

  // marginXFraction keeps the panel's decorative outer FRAME out of the border-line
  // search, which is right for a full screenshot - but a tightly calibrated region has
  // no frame, and its first cell starts almost immediately. Measured across every
  // single-row capture: the first cell's left border sits at x~3-5 while the margin
  // starts the scan at x=14, so that border is never seen and the FIRST cell is
  // silently dropped (the "detected 3, expected 4" off-by-one).
  //
  // Rather than shrink the margin (letting the frame back in on full captures), extend
  // outward from the cells actually found: the pitch is known and stable, so step one
  // cell further out at each end and keep it only if that span carries comparable INK
  // to the cells already found, and a plate.
  const columnDark = (x: number): number => {
    if (x < 0 || x >= cols) return 0;
    if (x >= xMin && x < xMax) return darkFractions[x - xMin];
    let dark = 0;
    for (let y = zoneTop; y < zoneBottom; y++) {
      if (data[y * cols + x] < geometry.darkLuminance) dark++;
    }
    return dark / zoneHeight;
  };
  const meanDarkOver = (x0: number, x1: number): number => {
    let sum = 0;
    let n = 0;
    for (let x = Math.round(x0); x < Math.round(x1); x++) {
      sum += columnDark(x);
      n++;
    }
    return n > 0 ? sum / n : 0;
  };
  if (cells.length > 0 && pitch > 0) {
    const inkFloor = median(cells.map((c) => meanDarkOver(c.x, c.x + c.w))) * 0.6;
    // Ink alone is too weak a test at the trailing end, because a row's reward text
    // sits beside the icons and is full of ink - measured, this walked two phantom
    // cells straight into the text of a 5-icon row and reported 7. A real cell is a
    // framed box, so the candidate must also yield a PLATE; text has no frame.
    const extend = (candidate: CellRect): CellRect | null => {
      if (meanDarkOver(candidate.x, candidate.x + candidate.w) < inkFloor) return null;
      const plate = findCellPlate(grayMat, candidate, rowTop, rowBottom, geometry);
      return plate ? Object.assign(candidate, { plate }) : null;
    };
    for (let added = 0; added < 2; added++) {
      const prevX = cells[0].x - pitch;
      if (prevX < Math.max(0, frameEnd)) break;
      const cell = extend({
        x: Math.round(prevX),
        y: zoneTop,
        w: Math.round(pitch),
        h: zoneHeight,
      });
      if (!cell) break;
      cells.unshift(cell);
    }
    for (let added = 0; added < 2; added++) {
      const last = cells[cells.length - 1];
      const nextX = last.x + last.w;
      if (nextX + pitch > cols) break;
      const cell = extend({ x: nextX, y: zoneTop, w: Math.round(pitch), h: zoneHeight });
      if (!cell) break;
      cells.push(cell);
    }
  }

  for (const cell of cells) {
    if (cell.plate == null) {
      cell.plate = findCellPlate(grayMat, cell, rowTop, rowBottom, geometry);
    }
  }

  return cells;
}

// --- Cell classification (cage and frame) -------------------------------------

export interface ClassifiedCell {
  cell: CellRect;
  profile: HueBandColumnProfile;
  /**
   * This cell's OWN frame colour - "none" when the frame is the plain brown one.
   *
   * Misnamed, and only `"none"` and `"blue"` are reachable. It is the FRAME,
   * which is per-panel state, not the rune's tier, which is its glyph ink and is
   * fixed per rune shape; and `"gold"` cannot occur because a gold frame is a
   * cage and is reported by `carriesForward`. Kept in the union only because the
   * ground-truth schema shares these names. EXPEDITION_LEAGUE_MECHANIC.md §5.1,
   * and ROADMAP item 8 for the case that this field should not exist.
   */
  tier: "none" | "gold" | "purple" | "blue";
  /** the succession cage: this slot's rune propagates to later encounters */
  carriesForward: boolean;
}

/**
 * Idea: sample ONLY the leftmost (or rightmost) columns of a cell, not a full
 * top+bottom+left+right box ring.
 *
 * A cell's X bounds come from the same precise per-column border detection that defines
 * the cell, so its left and right edge columns sit exactly on the real border - but its
 * Y bounds come from the cruder row-band calculation, so a full ring's top and bottom
 * rows are frequently 1-2px off the true border and pull the average back toward plain
 * background. Confirmed by raw pixel dump: the edge columns read a clean, strong border
 * hue; the top/bottom rows did not.
 */
function edgeWindowColumnProfile(
  cropBgra: (rect: CellRect) => any,
  rect: CellRect,
  thresholds: TierThresholds,
): HueBandColumnProfile {
  const bgra = cropBgra(rect);
  const hsv = toHsvMat(bgra);
  const result = hueBandColumnProfile(hsv, thresholds);
  hsv.delete();
  bgra.delete();
  return result;
}

/**
 * Idea: judge every cell against that SAME row's own low-quantile border reading, so no
 * separate background sample is needed and a whole-row tint cancels out.
 *
 * A single averaged hue against an absolute range cannot tell "this border is genuinely
 * tiered" from "ambient lighting or a whole-row hover tint pushed a plain border into the
 * same hue range". The game really does tint an entire row gold while the cursor is over
 * it, which would flag every cell in a hovered row. The fix is CONTRAST against a local
 * baseline: most cells in a real row are plain, so the baseline approximates "what a
 * plain border reads as in THIS capture", and it moves WITH the hover tint, so a
 * uniformly shifted row still reports "none" for every cell.
 *
 * A row with only one cell has no meaningful baseline and falls back to an
 * absolute-floor-only check.
 *
 * `cropBgra(rect)` must return an owned BGRA Mat for that rect; this function
 * deletes each crop it requests.
 */
export function classifyRowCells(
  cropBgra: (rect: CellRect) => any,
  cells: CellRect[],
  thresholds: TierThresholds,
): ClassifiedCell[] {
  const samples = cells.map((cell) => {
    // A cell's borders live at its LEFT edge - except where that edge sits at
    // the image boundary and the border is cropped away with it. Sampling there
    // reads bare parchment, which is gold-hued, and reliably reported an
    // ordinary first cell as caged on every full-panel capture. Such a cell is
    // still bounded on the RIGHT by a real line, so read its TIER from that side.
    const atImageEdge = cell.x <= 1;
    const innerW = Math.max(3, Math.round(cell.w * thresholds.edgeWindowFraction));
    // Reach a few px outside the cell on the left. The cage is drawn outside the
    // cell's own frame, and `detectCellsInRow` locks onto whichever strong line
    // it finds - which for a cell that has both is the inner one. Measured: in
    // full_uncropped_5rows the same cage column lands at cell.x=83 in row 2
    // (gold peak 0.92, inside the window) and cell.x=86 in row 1 (peak 0.20 -
    // the cage is at x 83-84, three px outside it). Same cage, same strip, found
    // or missed purely on where the split fell.
    //
    // The right window pads INWARD by the same amount rather than outward, for
    // the mundane reason that this function is not told the image width and
    // cannot clamp a rect that runs past it. It does not need to reach out: a
    // caged cell's right bar measures INSIDE its own right boundary.
    const outerPad = Math.min(cell.x, Math.round(cell.w * thresholds.cageOuterPadFraction));
    const left: CellRect = {
      x: cell.x - outerPad,
      y: cell.y,
      w: innerW + outerPad,
      h: cell.h,
    };
    const right: CellRect = {
      x: cell.x + cell.w - innerW - outerPad,
      y: cell.y,
      w: innerW + outerPad,
      h: cell.h,
    };
    const leftProfile = edgeWindowColumnProfile(cropBgra, left, thresholds);
    const rightProfile = edgeWindowColumnProfile(cropBgra, right, thresholds);
    return {
      cell,
      // Tier reads one edge; the cage needs both (see `cageGold`).
      profile: atImageEdge ? rightProfile : leftProfile,
      // A CAGE ENCLOSES: it has a bar at both of this cell's edges, so the weaker
      // of the two is the honest reading.
      //
      // Found necessary 2026-09-17, and it is what makes the outward reach above
      // safe. That reach reads into the 2px gutter between cells, so a caged
      // cell's RIGHT bar lands in its neighbour's LEFT window: measured across
      // the fixtures, every cell sitting to the right of a caged one jumped from
      // gold 0.00 (no reach) to 0.40-0.47 (with it), against a weakest real cage
      // of 0.56. A single absolute floor therefore had about 0.09 of room
      // between "misses real cages" and "flags every neighbour of one", which is
      // not a threshold, it is a coincidence - and the same 3px wander in cell
      // splitting that motivated the reach would close it. Taking the min drops
      // those neighbours to 0.00, because the bleed is one-sided by
      // construction. Two ADJACENT caged cells - a real case, per
      // ocr-playground's notes - still pass, since each has a bar on both sides.
      cageGold: Math.min(leftProfile.gold.max, rightProfile.gold.max),
    };
  });

  // The baseline is the 25th percentile, not the median. `median` returns the
  // upper of the two middle values, so a row where half the cells are caged took
  // its baseline FROM the cages: measured on a 4-cell row with 2 caged cells,
  // ambient came out equal to the cage reading, contrast went to 0, and both cages
  // were rejected. Every 2-cell row was degenerate the same way, and strictly worse
  // than a 1-cell row, which at least falls through to the absolute floor. That
  // matters because a row can carry more than one gilded rune
  // (EXPEDITION_LEAGUE_MECHANIC.md §4) - no fixture has one yet, which is why the
  // suite could not see this. The 25th percentile keeps "what a plain border reads
  // as in THIS capture" (and so survives a whole-row hover tint) while staying plain
  // until more than a quarter of the row is caged.
  const bandFloorLevel = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) * 0.25)];
  };
  const ambient =
    samples.length > 1
      ? {
          gold: bandFloorLevel(samples.map((s) => s.cageGold)),
          blue: bandFloorLevel(samples.map((s) => s.profile.blue.max)),
          purple: bandFloorLevel(samples.map((s) => s.profile.purple.max)),
        }
      : null;

  const qualifies = (own: number, band: "gold" | "blue" | "purple", floor: number, contrast: number) => {
    if (own < floor) return false;
    return (ambient ? own - ambient[band] : own) >= contrast;
  };
  const isTier = (s: (typeof samples)[number], band: "blue" | "purple") =>
    qualifies(s.profile[band].max, band, thresholds.ringFloor, thresholds.minRingContrast);
  const isCage = (s: (typeof samples)[number]) =>
    qualifies(s.cageGold, "gold", thresholds.cageFloor, thresholds.cageContrast);

  return samples.map((s) => {
    // Gold in the edge window means the cage, full stop: no positional test, no gold
    // `tier`. RETRACTED 2026-09-17, by measurement. Both existed to separate "the
    // cage's gold" from "the rune's OWN gold frame", on the strength of an opulent
    // rune being gold-tiered AND caged. Scanning a caged opulent cell column by
    // column shows it has no gold frame to separate: outside-in it reads cage gold
    // (H~20-24, S~110-120, V~170-200), then the SAME dark brown frame every other
    // cell has (H~11-15, S~95-110, V~135), then parchment. A caged `protective`
    // cell one fixture over has the identical structure. The gold that was read as
    // opulent's "tier" is its GLYPH, drawn in gold ink on the plate. The positional
    // gate also cost real cages: it rejected gold peaks at window offsets 5-7, which
    // is where the cage line lands when cell splitting puts the cell's left edge a
    // pixel or three inside it. See EXPEDITION_LEAGUE_MECHANIC.md §5.1.
    const carriesForward = isCage(s);

    // Tier is the rune's OWN frame colour. Only blue and purple can be that - gold
    // belongs to the cage - so nothing here can return "gold". Not the rune's tier in
    // the game's sense (see ClassifiedCell.tier).
    let tier: ClassifiedCell["tier"] = "none";
    let bestContrast = -Infinity;
    for (const band of ["blue", "purple"] as const) {
      if (!isTier(s, band)) continue;
      const contrast = s.profile[band].max - (ambient ? ambient[band] : 0);
      if (contrast > bestContrast) {
        bestContrast = contrast;
        tier = band;
      }
    }

    return { cell: s.cell, profile: s.profile, tier, carriesForward };
  });
}

// --- Panel locator -----------------------------------------------------------

/** How far the gold-profile strip reaches beyond the outer cells, as a fraction of cell width. */
const STRIP_REACH_FRACTION = 0.12;

// Idea: the strongest column step in the crop is the panel's frame (the idea is
// RuneHelper's PanelPreparation.cpp). Measured 2026-12-10 over all 49 fixtures, span 3
// and contrast 30:
//  - RIGHT edge, searched from 0.55 of the width: on tight crops the strongest step is
//    the panel's own frame at 0.92-1.00 (share of rows 0.28-0.91). With 20% of the width
//    padded each side, dark and bright noise put it within 4 px of the true edge in every
//    fixture (share 0.60-0.87); a busy surround (24 px blocks of 10-230) misses about half.
//  - LEFT edge, searched up to 0.30: on tight crops it also finds INTERNAL edges (cell
//    frames) as far in as 0.17 at share up to 0.60, which a surround padded edge
//    (share 0.22-0.88) cannot be told from by strength. So the left edge is only looked
//    for when the right edge was found: a surround on the right is the sign that the
//    region is loose, and a tight crop is never narrowed on either side.
// Why it matters: the row-line test counts dark pixels as a share of the scanned
// width, and surround columns dilute it (a bright surround found no rows at all).
const PANEL_EDGE_SPAN = 3;
const PANEL_EDGE_CONTRAST = 30;
const NEAR_BEST = 0.85;
const PANEL_RIGHT_MIN_SHARE = 0.25;
const PANEL_LEFT_MIN_SHARE = 0.2;
const PANEL_RIGHT_SEARCH_FROM = 0.55;
const PANEL_LEFT_SEARCH_TO = 0.3;
/**
 * Plausibility guard on the right edge: the strip behind it must be a uniform surround
 * (grey noise of range 55 dark / 90 bright in the loose-crop tests; 100 allows both) in
 * at least this share of rows. Without it any column from 0.55 to 0.90 with a strong step
 * narrowed a TIGHT crop, dropping the cells right of it; "a tight crop is never touched"
 * then rested only on the 49 snapshots.
 */
const SURROUND_MAX_RANGE = 100;
const SURROUND_SAMPLE_PX = 16;
const SURROUND_MIN_SHARE = 0.5;
/** A right edge at or beyond this fraction of the width is the crop's own edge: leave it. */
const PANEL_RIGHT_MAX_FRACTION = 0.9;
/** A left edge nearer than this fraction of the width is the crop's own edge: leave it. */
const PANEL_LEFT_MIN_FRACTION = 0.05;

/**
 * The column with the most rows that step by >= the contrast, and that count. With
 * `nearest`, the nearest column to the crop's centre whose count is within
 * NEAR_BEST of the best instead: a busy surround has block edges of its own that can
 * beat the panel's frame by a few rows (measured: the true edge sat at 0.60-0.68
 * against a stray 0.63-0.70), but they lie outward of it, never inside.
 */
function strongestStep(
  data: Uint8Array,
  rows: number,
  cols: number,
  from: number,
  to: number,
  nearest: "none" | "left" = "none",
): { x: number; count: number } {
  const counts: number[] = [];
  let bestX = -1;
  let bestCount = 0;
  for (let x = from; x <= to; x++) {
    let count = 0;
    for (let y = 0; y < rows; y++) {
      const o = y * cols + x;
      let l = 0;
      let r = 0;
      for (let k = 1; k <= PANEL_EDGE_SPAN; k++) {
        l += data[o - k];
        r += data[o + k];
      }
      if (Math.abs(l - r) >= PANEL_EDGE_CONTRAST * PANEL_EDGE_SPAN) count++;
    }
    counts.push(count);
    if (count > bestCount) {
      bestCount = count;
      bestX = x;
    }
  }
  if (nearest === "left" && bestX >= 0) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] >= bestCount * NEAR_BEST) return { x: from + i, count: counts[i] };
    }
  }
  return { x: bestX, count: bestCount };
}

/**
 * Share of rows whose strip just OUTSIDE column `x` is uniform (max - min within
 * SURROUND_MAX_RANGE over SURROUND_SAMPLE_PX columns). The edge the locator wants has a
 * surround behind it; an internal edge has panel content (cells, text, frames) on both
 * sides, whose rows are not uniform.
 */
function outerUniformShare(data: Uint8Array, rows: number, cols: number, x: number): number {
  const from = x + PANEL_EDGE_SPAN + 2;
  const to = Math.min(cols, from + SURROUND_SAMPLE_PX);
  if (to - from < 4) return 0;
  let uniform = 0;
  for (let y = 0; y < rows; y++) {
    let lo = 255;
    let hi = 0;
    for (let i = from; i < to; i++) {
      const v = data[y * cols + i];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    if (hi - lo <= SURROUND_MAX_RANGE) uniform++;
  }
  return uniform / rows;
}

/**
 * Idea: a surround on the right (uniform strip behind a strong column step) means the
 * crop is loose, so the step is the panel's frame; a tight crop is never narrowed.
 *
 * Returns the panel's column range inside the crop: [0, cols) when the crop already ends
 * at the panel or no edge is convincing, otherwise the frame columns found.
 */
export function locatePanelColumns(grayMat: any): { left: number; right: number } {
  const rows: number = grayMat.rows;
  const cols: number = grayMat.cols;
  const data: Uint8Array = grayMat.data;
  const whole = { left: 0, right: cols };
  if (cols < 4 * PANEL_EDGE_SPAN) return whole;
  const r = strongestStep(
    data,
    rows,
    cols,
    Math.floor(cols * PANEL_RIGHT_SEARCH_FROM),
    cols - PANEL_EDGE_SPAN - 1,
    "left",
  );
  if (r.x < 0 || r.count < PANEL_RIGHT_MIN_SHARE * rows || r.x >= cols * PANEL_RIGHT_MAX_FRACTION) {
    return whole;
  }
  if (outerUniformShare(data, rows, cols, r.x) < SURROUND_MIN_SHARE) return whole;
  const l = strongestStep(data, rows, cols, PANEL_EDGE_SPAN, Math.floor(cols * PANEL_LEFT_SEARCH_TO));
  const leftOk =
    l.x >= cols * PANEL_LEFT_MIN_FRACTION && l.count >= PANEL_LEFT_MIN_SHARE * rows;
  return { left: leftOk ? l.x : 0, right: r.x };
}

// --- Whole panel -------------------------------------------------------------

export interface DetectedRow extends RowBand {
  cells: CellRect[];
  /**
   * Gold column profile over the strip (first cell's left edge, padded outward by
   * the cage reach, to the last cell's right edge), in full-image pixels. Absent
   * when the row has no cells or no thresholds were given.
   */
  strip?: { x: number; width: number; goldProfile: number[] };
}

/**
 * Idea: run the stages above in order on the panel's own columns, then shift x back so
 * every coordinate returned is still a column of the full crop.
 *
 * Image -> rows -> cells, in full-image pixel coordinates. `thresholds` enables the
 * gold-column border signal during cell splitting and the strip gold profile; passing
 * null falls back to dark-lines-only, which is still correct for a row with no caged
 * cells.
 */
export function detectPanel(
  bgraMat: any,
  geometry: PanelGeometry = PANEL_GEOMETRY_DEFAULTS,
  thresholds: TierThresholds | null = null,
): DetectedRow[] {
  const full = toGrayMat(bgraMat);
  let left: number;
  let right: number;
  try {
    ({ left, right } = locatePanelColumns(full));
  } finally {
    full.delete();
  }
  const narrowed = left > 0 || right < bgraMat.cols;
  const view = narrowed ? columnRangeView(bgraMat, left, right) : bgraMat;
  let gray: any = null;
  let hsv: any = null;
  try {
    gray = toGrayMat(view);
    hsv = toHsvMat(view);
  } catch (e) {
    gray?.delete();
    throw e;
  } finally {
    if (narrowed) view.delete();
  }
  try {
    // A surround on the left that the locator could not find (dark noise next to the
    // panel's own dark left side has no edge) would add dark columns to every row and
    // make each row read as a boundary line: measured, a dark surround turned all five
    // rows of full_uncropped_5rows into 4 px slivers. The row-line test therefore
    // skips the region where the locator would have looked for that edge.
    const scanFromX = narrowed && left === 0 ? Math.floor(gray.cols * PANEL_LEFT_SEARCH_TO) : 0;
    const { xMin, xMax } = rowScanSpan(gray.cols, geometry, scanFromX);
    const maxBorderPx = Math.round((gray.cols - scanFromX) * BORDER_MAX_WIDTH_FRACTION);
    const isBorderBetween = (y0: number, y1: number): boolean => {
      if (y1 - y0 > maxBorderPx) return false;
      for (let y = y0; y < y1; y++) {
        if (rowDarkFraction(gray, y, xMin, xMax, geometry.darkLuminance) < BORDER_ROW_DARK_FRACTION) {
          return false;
        }
      }
      return true;
    };
    const bands = keepContiguousRowStack(detectRowBands(gray, geometry, scanFromX), isBorderBetween);
    return bands.map((band) => {
      const cells = detectCellsInRow(gray, hsv, band.top, band.bottom, geometry, thresholds);
      const row: DetectedRow = { ...band, cells };
      if (thresholds && cells.length > 0) {
        // A cage's bars sit a few px OUTSIDE the cell box on both sides. Measured on
        // the last cell of runeshape 1440p-6 (47px wide): its right bar lands 5-6px
        // beyond the box, and with no reach on that side the strip ended before the
        // bar, so a gilded slot read plain. The reach is symmetric so the equal slots
        // the renderer cuts stay centred on the cells.
        const first = cells[0];
        const last = cells[cells.length - 1];
        const reach = Math.round(first.w * STRIP_REACH_FRACTION);
        const x0 = Math.max(0, first.x - reach);
        const x1 = Math.min(hsv.cols, last.x + last.w + reach);
        const zoneTop = Math.min(...cells.map((c) => c.y));
        const zoneBottom = Math.max(...cells.map((c) => c.y + c.h));
        row.strip = {
          x: x0,
          width: x1 - x0,
          goldProfile: goldColumnProfile(hsv, x0, x1, zoneTop, zoneBottom, thresholds),
        };
      }
      if (left > 0) {
        row.cells = row.cells.map((c) => ({ ...c, x: c.x + left }));
        if (row.strip) row.strip = { ...row.strip, x: row.strip.x + left };
      }
      return row;
    });
  } finally {
    gray.delete();
    hsv.delete();
  }
}
