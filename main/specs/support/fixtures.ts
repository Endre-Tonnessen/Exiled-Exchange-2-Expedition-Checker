// Loading fixture captures and their ground truth.
//
// Fixtures are 24-bit BMP or PNG. BMP because `@wokwi/bmp-ts` is already a
// dependency of this package (HeistGemFinder decodes heist-lock.bmp with it), so
// the suite needs no image-decoding dependency of its own; the first fixtures were
// converted from ocr-playground's PNGs and verified pixel-identical on 200 random
// pixels per image. PNG (decoded by ./png.ts on node:zlib, still no dependency) is
// for third-party captures, which are kept byte-identical: converting them to BMP
// would nearly double their size.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import Bmp from "@wokwi/bmp-ts";
import type { ImageData } from "../../src/vision/utils";
import { decodePng } from "./png";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FIXTURES_DIR = path.join(HERE, "..", "fixtures");
export const IMAGES_DIR = path.join(FIXTURES_DIR, "images");
export const GROUND_TRUTH_DIR = path.join(FIXTURES_DIR, "ground-truth");

/**
 * Decodes a fixture BMP into the BGRA `ImageData` the vision layer expects.
 *
 * !! The swap below is the whole point. !! bmp-ts hands back RGBA (or ABGR with
 * its default options); `PoeWindow.screenshot()` produces BGRA, and every hue
 * threshold in rune-vision.ts is calibrated on BGRA. Feed RGBA in and red and
 * blue trade places: gold cage borders read as blue, so every cage is missed and
 * plain cells report as tiered. A fixture loader that got this wrong would make
 * the detector look broken when it isn't - or, worse, hide a real regression.
 */
export function loadFixtureImage(relPath: string): ImageData {
  const buf = fs.readFileSync(path.join(IMAGES_DIR, relPath));
  const decoded =
    path.extname(relPath).toLowerCase() === ".png"
      ? (() => {
          const p = decodePng(buf);
          return { width: p.width, height: p.height, data: p.rgba };
        })()
      : Bmp.decode(buf, { toRGBA: true });
  const rgba = decoded.data;
  const bgra = new Uint8Array(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    bgra[i] = rgba[i + 2]; // B
    bgra[i + 1] = rgba[i + 1]; // G
    bgra[i + 2] = rgba[i]; // R
    // 24-bit BMPs carry no alpha and bmp-ts writes 0; a real screenshot is
    // opaque, and the detector's BGRA2BGR/BGRA2GRAY conversions drop this byte
    // either way.
    bgra[i + 3] = 255;
  }
  return { width: decoded.width, height: decoded.height, data: bgra };
}

export type GroundTruthTier = "none" | "gold" | "purple" | "blue";

export interface GroundTruthCell {
  /** Omitted when the cell's border colour was never dictated - then it is not graded. */
  tier?: GroundTruthTier;
  /** Omitted when the cage was never dictated - then it is not graded (same rule as `tier`). */
  carriesForward?: boolean;
  /** Not graded by the detector suite (identity is resolved in the renderer, from text). */
  runeId?: string;
}

export interface GroundTruthRow {
  /**
   * Not graded by the detector suite - kept for the OCR and renderer-join tests. Omitted on a
   * row that only marks a detected-but-ungraded row (an optional row whose text is cut off or
   * is "Undiscovered"); the replay suites then do not count it.
   */
  rewardText?: string;
  /** `[]` is allowed on an optional row whose icons are not worth counting. */
  cells: GroundTruthCell[];
  /**
   * The crop cuts this row's content (its text, icons or succession cage), so the row is
   * OPTIONAL: found, it is neither a hit nor a phantom; missed, it is not a miss. Which edge
   * is cut: "top" or "bottom". Rows are optional because a half-seen row cannot be graded
   * fairly - the truth files used to disagree (some counted such rows as misses, some left
   * them out so a detection read as a phantom), see FINDINGS R48.
   */
  partial?: "top" | "bottom";
  /**
   * The game shows this row as "Undiscovered" (scribbled icons, no reward). Optional like
   * `partial`: the detector may or may not return it, and neither is wrong.
   */
  undiscovered?: true;
}

/** Optional rows are not graded: found is not a hit or a phantom, missed is not a miss. */
export function isOptionalRow(row: GroundTruthRow): boolean {
  return row.partial !== undefined || row.undiscovered === true;
}

export interface GroundTruth {
  notes: string;
  /** Where this file came from, so a disagreement can be traced back to the dictation. */
  source?: string;
  /** Rewards shown with a recipe the game has since changed or removed; only the renderer's replay uses it. */
  oldRecipes?: string[];
  /** Path under specs/fixtures/images. */
  image: string;
  region: { x: number; y: number; width: number; height: number } | null;
  /**
   * Height in px of the game screen the capture was taken at, where known (RuneHelper: from
   * the folder width at 16:9; RuneShape: from the file name). Most fixtures are crops, so
   * the image's own height says nothing about it. Unset: the detector runs unscaled.
   */
  screenHeight?: number;
  rows: GroundTruthRow[];
}

export interface LoadedGroundTruth {
  /** Path relative to the ground-truth root, "/"-separated, used as the test title. */
  name: string;
  data: GroundTruth;
}

/** Walks GROUND_TRUTH_DIR recursively so fixtures can be grouped in subfolders. */
export function loadAllGroundTruth(dir = GROUND_TRUTH_DIR, rel = ""): LoadedGroundTruth[] {
  const out: LoadedGroundTruth[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const name = rel ? `${rel}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...loadAllGroundTruth(full, name));
    else if (entry.name.endsWith(".json")) {
      out.push({ name, data: JSON.parse(fs.readFileSync(full, "utf8")) as GroundTruth });
    }
  }
  return out;
}
