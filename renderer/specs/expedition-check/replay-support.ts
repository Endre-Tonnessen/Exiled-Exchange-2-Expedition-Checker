import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalize, parseLine } from "@/web/expedition-check/parsing";
import {
  isFewCharsAway,
  normalizeComboRowText,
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

export interface TruthFile {
  image: string;
  rows?: { rewardText?: string; cells?: TruthCell[] }[];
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
  cells: { carriesForward: boolean; tier: "none" | "gold" | "purple" | "blue" }[];
}

export interface VisionSnapshot {
  width: number;
  height: number;
  region: { x: number; y: number; width: number; height: number };
  result: { rows: VisionStrip[] };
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

// Key of each recipe name, computed once per table: the lookup below runs per row.
const keyCache = new WeakMap<CombinationTable, { c: Combination; key: string }[]>();
function keyed(table: CombinationTable) {
  let k = keyCache.get(table);
  if (!k) {
    k = table.combinations.map((c) => ({ c, key: normalizeComboRowText(c.name).key }));
    keyCache.set(table, k);
  }
  return k;
}

/**
 * The recipes a reward text can mean, from the text alone: today's identity
 * logic (lookupCombination's name, level and quantity steps) WITHOUT its
 * cell-count filter. A row is "text-unique" when exactly one recipe is left.
 * That is the ceiling for naming runes without trusting the vision layer's
 * cell count. Task 4 swaps this for the production resolver.
 */
export function textOnlyRecipe(table: CombinationTable, rawText: string): Combination[] {
  const { key, level, quantity } = normalizeComboRowText(rawText);
  const all = keyed(table);
  let pool = all.filter((e) => e.key === key).map((e) => e.c);
  if (pool.length === 0) pool = all.filter((e) => isFewCharsAway(e.key, key)).map((e) => e.c);
  if (pool.length === 0) return [];
  if (level !== null) {
    const byLevel = pool.filter((c) => c.level === level);
    if (byLevel.length > 0) pool = byLevel;
  }
  if (quantity !== null) {
    const byQuantity = pool.filter((c) => c.quantity === quantity);
    if (byQuantity.length > 0) pool = byQuantity;
  }
  return pool;
}
