// Entry point for the rune layer: a screenshot and a calibrated region in,
// per-row cell geometry and border classification out.
//
// Deliberately knows NOTHING about reward text, recipes, prices or ratings.
// Naming a rune happens in the renderer (rune-identity.ts), which already has
// the OCR text and needs no pixels. Splitting it that way is what keeps the two
// layers independent: this one never has to wait for OCR to finish, and OCR
// never has to wait for this. See EXPEDITION_RUNE_PORT_PLAN.md.
//
// Runs inside the vision worker thread (link-worker.ts), unlike the Windows OCR
// call which is a subprocess spawned from the main thread. That is the other
// half of the independence: the two genuinely run in parallel, so turning this
// on cannot slow the reward pricing down.

// `cv` is a live binding - wasm-bindings assigns it asynchronously in init(),
// and every use below happens well after that, so importing it at module load
// is safe as long as nothing dereferences it at load time.
import { cv, cvMatFromImage } from "../wasm-bindings";
import { cropImageFraction, type FractionRect, type ImageData } from "../utils";
import {
  detectPanel,
  classifyRowCells,
  DEFAULT_TIER_THRESHOLDS,
  PANEL_GEOMETRY_DEFAULTS,
  type CellRect,
} from "./panel-detector";

/** One rune cell, as the renderer receives it. Geometry is in fractions of the captured region, never pixels, so the overlay can position without knowing the capture size. */
export interface RuneCellResult {
  index: number;
  /** left edge, fraction (0-1) of the region's width */
  x: number;
  /** width, fraction (0-1) of the region's width */
  width: number;
  /** top edge, fraction (0-1) of the region's height */
  y: number;
  /** height, fraction (0-1) of the region's height */
  height: number;
  /** the rune's own frame colour - independent of the cage */
  tier: "none" | "gold" | "purple" | "blue";
  /** this slot propagates its rune to every later encounter in the chain */
  carriesForward: boolean;
}

export interface RuneRowResult {
  /** top of the row band, fraction (0-1) of the region's height */
  y: number;
  /** height of the row band, fraction (0-1) of the region's height */
  height: number;
  cells: RuneCellResult[];
  /**
   * Gold column profile over the strip, for cutting it into the recipe's slots in
   * the renderer (rune-slots.ts). Fractions are of the region. Absent when the
   * row has no cells. `goldProfile` has GOLD_PROFILE_BINS entries across `width`:
   * per-bin peak share of gold-band pixels down the icon zone.
   */
  strip?: { x: number; width: number; goldProfile: number[] };
}

export interface RuneDetectionResult {
  elapsed: number;
  rows: RuneRowResult[];
  /** set only when no rows were found, to explain why rather than just reporting nothing */
  diagnostic?: string;
}

/** Scales this close to 1 are skipped: resampling would only blur. */
const SCALE_DEADBAND = 0.03;
/** Guards a bogus screen height from asking for a huge or empty image. */
const MIN_SCALE = 0.25;
const MAX_SCALE = 4;

export interface DetectOptions {
  /**
   * Height the crop is scaled to match (1440 is the reference the pixel-sized constants
   * were tuned on). OPT-IN: unset means no scaling. Measured 2026-12-10 over the fixtures
   * that know their screen height, scaling to 1440 made the rune suite worse
   * (rows 270 -> 195 of 351; RuneHelper 1280 66 -> 33, 1920 80 -> 35, 3840 cells 22 -> 11,
   * 2560 unchanged because its scale is 1), see the README. The detector's own sizes are
   * mostly fractions already, and resampling thickens or thins the 4 px row borders
   * that its line test and the contiguous-stack gap are written around.
   */
  referenceHeight?: number;
  /**
   * Height of the screen the crop was cut from. Defaults to the screenshot's own
   * height, which is right in the app; fixtures are crops, so a test passes it.
   */
  screenHeight?: number;
}

/**
 * Scales the crop by referenceHeight / screenHeight so one set of pixel sizes fits
 * every resolution: at 2560x1440 the detector found 3 strips for about 9 text rows
 * (RuneHelper 2560/test00). Area averaging going down, cubic going up. Returns the
 * input itself when no scaling applies; the caller deletes only what is not it.
 */
function scaleToReference(mat: any, scale: number): any {
  if (!Number.isFinite(scale) || Math.abs(scale - 1) <= SCALE_DEADBAND) return mat;
  const s = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
  const size = new cv.Size(Math.max(8, Math.round(mat.cols * s)), Math.max(8, Math.round(mat.rows * s)));
  const out = new cv.Mat();
  try {
    cv.resize(mat, out, size, 0, 0, s < 1 ? cv.INTER_AREA : cv.INTER_CUBIC);
  } catch (e) {
    out.delete();
    throw e;
  }
  return out;
}

/**
 * Detects rune rows and cells in the calibrated region of a screenshot.
 *
 * Never throws for image reasons: a bad frame, a stale region or a panel that
 * is not open should come back as zero rows, not an exception - this runs on a
 * poll timer for as long as the overlay is up.
 */
export function detectExpeditionRunes(
  screenshot: ImageData,
  rect: FractionRect,
  opts: DetectOptions = {},
): RuneDetectionResult {
  const start = performance.now();
  const cropped = cropImageFraction(screenshot, rect);
  if (cropped.width < 8 || cropped.height < 8) {
    return { elapsed: performance.now() - start, rows: [], diagnostic: "Capture region is too small to analyse." };
  }

  // BGRA, straight from the native screenshot - every hue threshold downstream
  // assumes that byte order. See rune-vision.ts's channel-order note.
  const original = cvMatFromImage(cropped);
  let bgra: any = original;
  try {
    bgra = scaleToReference(
      original,
      opts.referenceHeight === undefined
        ? 1
        : opts.referenceHeight / (opts.screenHeight ?? screenshot.height),
    );
    // Everything below is in the scaled pixels; the output is fractions of the region,
    // so the scale never leaves this function and the renderer join is unaffected.
    cropped.width = bgra.cols;
    cropped.height = bgra.rows;
    const detected = detectPanel(bgra, PANEL_GEOMETRY_DEFAULTS, DEFAULT_TIER_THRESHOLDS);
    if (detected.length === 0) {
      return {
        elapsed: performance.now() - start,
        rows: [],
        diagnostic:
          `No reward rows found in a ${cropped.width}x${cropped.height}px region. ` +
          `If the Combinations panel is open, the calibrated region probably does not line up with it.`,
      };
    }

    const rows: RuneRowResult[] = detected.map((row) => {
      const classified =
        row.cells.length > 0
          ? classifyRowCells(
              (cell: CellRect) => bgra.roi(new cv.Rect(cell.x, cell.y, cell.w, cell.h)).clone(),
              row.cells,
              DEFAULT_TIER_THRESHOLDS,
            )
          : [];

      return {
        strip: row.strip && {
          x: row.strip.x / cropped.width,
          width: row.strip.width / cropped.width,
          goldProfile: row.strip.goldProfile,
        },
        y: row.top / cropped.height,
        height: (row.bottom - row.top) / cropped.height,
        cells: classified.map((c, index) => ({
          index,
          x: c.cell.x / cropped.width,
          width: c.cell.w / cropped.width,
          y: c.cell.y / cropped.height,
          height: c.cell.h / cropped.height,
          tier: c.tier,
          carriesForward: c.carriesForward,
        })),
      };
    });

    return { elapsed: performance.now() - start, rows };
  } finally {
    if (bgra !== original) bgra.delete();
    original.delete();
  }
}
