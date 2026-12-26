import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalize, parseLine } from "@/web/expedition-check/parsing";
import {
  resolveRecipe,
  type Combination,
  type CombinationTable,
} from "@/web/expedition-check/rune-identity";
// Cross-package relative import, same reasoning as parse-corpus.test.ts: the
// module imports nothing, and the real function beats a copy that could drift.
import { normalizeQuantityPrefix } from "../../../main/src/vision/ocr-text-repair";

// Shared by the replay suites (ocr-replay.test.ts, rune-replay.test.ts): loading
// the recorded snapshots, walking the ground truth, and pairing OCR lines with
// truth rows. Moved out of ocr-replay.test.ts unchanged so both suites grade the
// same pairing.

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const FIXTURES = path.join(HERE, "..", "..", "..", "main", "specs", "fixtures");
export const TRUTH_DIR = path.join(FIXTURES, "ground-truth");
export const OCR_DIR = path.join(FIXTURES, "ocr");
export const VISION_DIR = path.join(FIXTURES, "vision");
export const COMBINATIONS_PATH = path.join(
  HERE,
  "..",
  "..",
  "public",
  "data",
  "expedition",
  "rune-combinations.json",
);

export function walk(dir: string, rel = ""): string[] {
  const out: string[] = [];
  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const e of entries) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), r));
    else if (e.name.endsWith(".json")) out.push(r);
  }
  return out;
}

export interface TruthCell {
  runeId?: string | null;
  carriesForward?: boolean;
  tier?: string;
}

export interface TruthRow {
  rewardText?: string;
  cells?: TruthCell[];
  /** The crop cuts the row: optional, see main/specs/fixtures/README.md (Schema). */
  partial?: "top" | "bottom";
  /** The game's "Undiscovered" row: optional too. */
  undiscovered?: true;
}

export interface TruthFile {
  image: string;
  rows?: TruthRow[];
  /** Rewards it shows with a recipe the game has since changed or removed: see recipesFor. */
  oldRecipes?: string[];
}

/**
 * Same rule as isOptionalRow in main/specs/support/fixtures.ts (a copy: the renderer
 * specs read the truth as plain JSON and import nothing from main's spec support).
 */
export function isOptionalTruthRow(row: TruthRow): boolean {
  return row.partial !== undefined || row.undiscovered === true;
}

export interface OcrWord {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrSnapshotLine {
  text: string;
  words: OcrWord[];
}

export interface OcrSnapshot {
  width: number;
  height: number;
  lines: OcrSnapshotLine[];
}

export interface VisionStrip {
  y: number;
  height: number;
  cells: { tier: "none" | "gold" | "purple" | "blue" }[];
}

export interface VisionSnapshot {
  width: number;
  height: number;
  region: { x: number; y: number; width: number; height: number };
  result: { rows: VisionStrip[]; gildedColumns: (boolean | null)[] };
}

export function loadTruth(name: string): TruthFile {
  return JSON.parse(fs.readFileSync(path.join(TRUTH_DIR, name), "utf8"));
}

export function loadOcrSnapshot(image: string): OcrSnapshot | null {
  const p = path.join(OCR_DIR, `${image}.ocr.json`);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
}

export function loadVisionSnapshot(image: string): VisionSnapshot | null {
  const p = path.join(VISION_DIR, `${image}.vision.json`);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
}

export function loadCombinationTable(): CombinationTable {
  return JSON.parse(fs.readFileSync(COMBINATIONS_PATH, "utf8"));
}

/**
 * The recipe table a capture is graded with: the shipped one, with the old recipe put back
 * for each reward the capture shows that way. Otherwise every recipe the game changes would cost coverage.
 */
export function recipesFor(truth: TruthFile, table: CombinationTable): CombinationTable {
  const names = truth.oldRecipes;
  if (!names) return table;
  const old: CombinationTable["combinations"] = JSON.parse(
    fs.readFileSync(path.join(FIXTURES, "old-recipes.json"), "utf8"),
  ).combinations;
  return {
    ...table,
    combinations: [
      ...table.combinations.filter((c) => !names.includes(c.name)),
      ...old.filter((c) => names.includes(c.name)),
    ],
  };
}

// The order production runs in WindowsOcr.ts: trim, repair the quantity prefix,
// drop empty lines; then the renderer's parseLine.
export function repairLines(texts: string[]): string[] {
  return texts.map((t) => normalizeQuantityPrefix(t.trim())).filter((t) => t.length > 0);
}

export function parseSnapshotLines(texts: string[]) {
  return repairLines(texts)
    .map((t) => parseLine(t))
    .filter((r): r is NonNullable<typeof r> => r !== null);
}

/**
 * Greedy in line order; each truth row is matched at most once. Returns, per
 * parsed line, the index into `truthParsed` it matched (or -1). Truth rows that
 * parseLine rejects (null) are never matched.
 */
export function matchLinesToTruth(
  parsed: { name: string }[],
  truthParsed: ({ name: string } | null)[],
): number[] {
  const used = new Array<boolean>(truthParsed.length).fill(false);
  return parsed.map((row) => {
    const i = truthParsed.findIndex(
      (t, k) => !used[k] && t !== null && normalize(t.name) === normalize(row.name),
    );
    if (i >= 0) used[i] = true;
    return i;
  });
}

/** A fixture's group in the score tables: own, EA, RH <width>, RS. */
export function fixtureGroup(image: string): string {
  const m = image.match(/^external\/runehelper\/(\d+)\//);
  if (m) return `RH ${m[1]}`;
  if (image.startsWith("external/exile-appraiser/")) return "EA";
  if (image.startsWith("external/runeshape-price-checker/")) return "RS";
  return "own";
}

/**
 * The recipes a reward text can mean, from the text alone: the production
 * resolver (resolveRecipe) with no cell-count hint, so the replay grades the
 * code that ships rather than a copy of it. A row is "text-unique" when exactly
 * one recipe is left. That is the ceiling for naming runes without trusting the
 * vision layer's cell count.
 */
export function textOnlyRecipe(table: CombinationTable, rawText: string): Combination[] {
  const r = resolveRecipe(table, rawText);
  if (r.status === "resolved") return [r.recipe];
  return r.status === "ambiguous" ? r.candidates : [];
}
