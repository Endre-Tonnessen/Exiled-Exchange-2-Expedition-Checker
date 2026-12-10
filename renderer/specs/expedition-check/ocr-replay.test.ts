import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalize, parseLine } from "@/web/expedition-check/parsing";
// Cross-package relative import, same reasoning as parse-corpus.test.ts: the
// module imports nothing, and the real function beats a copy that could drift.
import { normalizeQuantityPrefix } from "../../../main/src/vision/ocr-text-repair";

// Replays recorded Windows OCR output (main/specs/fixtures/ocr/, see the README
// section "OCR snapshots") through the price-check's own parse step and grades
// it against the fixtures' ground truth (`rows[].rewardText`). This guards the
// text side the way the rune suite guards the pixel side: a change to
// normalizeQuantityPrefix or parseLine that loses rows shows up as a score drop.
//
// The scores are golden (ocr-baseline.json): they record HOW MUCH we get right,
// never the answers. Imported fixtures that score low are expected and recorded
// as they are. The truth is never filled from our output.
//
//   UPDATE_OCR_BASELINE=1 npx --no -- vitest run specs/expedition-check/ocr-replay
//
// re-records after an improvement (or a new fixture).

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(HERE, "..", "..", "..", "main", "specs", "fixtures");
const TRUTH_DIR = path.join(FIXTURES, "ground-truth");
const OCR_DIR = path.join(FIXTURES, "ocr");
const BASELINE_PATH = path.join(FIXTURES, "ocr-baseline.json");
const UPDATING = process.env.UPDATE_OCR_BASELINE === "1";

export interface OcrScore {
  /** Truth rows whose rewardText parses; the denominator. */
  truthRows: number;
  matched: number;
  exactQty: number;
  /** Truth rows nothing matched. */
  missed: number;
  /** Parsed OCR rows that matched no truth row. */
  phantom: number;
  /** Truth rows whose own rewardText parseLine rejects: not gradable, not "missed". */
  truthUnparsed: number;
}

// The order production runs in WindowsOcr.ts: trim, repair the quantity prefix,
// drop empty lines; then the renderer's parseLine.
export function parseSnapshotLines(texts: string[]) {
  return texts
    .map((t) => normalizeQuantityPrefix(t.trim()))
    .filter((t) => t.length > 0)
    .map((t) => parseLine(t))
    .filter((r): r is NonNullable<typeof r> => r !== null);
}

// Greedy in line order; each truth row is matched at most once.
export function scoreReplay(
  lineTexts: string[],
  truthTexts: string[],
): OcrScore {
  const parsed = parseSnapshotLines(lineTexts);
  const truthParsed = truthTexts.map((t) => parseLine(t));
  const truth = truthParsed.filter((r): r is NonNullable<typeof r> => !!r);
  const used = new Array<boolean>(truth.length).fill(false);
  let matched = 0;
  let exactQty = 0;
  let phantom = 0;
  for (const row of parsed) {
    const i = truth.findIndex(
      (t, k) => !used[k] && normalize(t.name) === normalize(row.name),
    );
    if (i < 0) {
      phantom++;
      continue;
    }
    used[i] = true;
    matched++;
    if (truth[i].quantity === row.quantity) exactQty++;
  }
  return {
    truthRows: truth.length,
    matched,
    exactQty,
    missed: truth.length - matched,
    phantom,
    truthUnparsed: truthTexts.length - truth.length,
  };
}

interface TruthFile {
  image: string;
  rows?: { rewardText?: string }[];
}

function walk(dir: string, rel = ""): string[] {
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

interface Case {
  name: string;
  truthTexts: string[] | null; // null = no gradable truth
  lines: string[] | null; // null = no snapshot
}

function loadCases(): Case[] {
  return walk(TRUTH_DIR).map((name) => {
    const truth = JSON.parse(
      fs.readFileSync(path.join(TRUTH_DIR, name), "utf8"),
    ) as TruthFile;
    const texts = (truth.rows ?? []).map((r) => r.rewardText);
    const gradable =
      texts.length > 0 && texts.every((t) => typeof t === "string" && t);
    const snap = path.join(OCR_DIR, `${truth.image}.ocr.json`);
    const lines = fs.existsSync(snap)
      ? (
          JSON.parse(fs.readFileSync(snap, "utf8")) as {
            lines: { text: string }[];
          }
        ).lines.map((l) => l.text)
      : null;
    return {
      name,
      truthTexts: gradable ? (texts as string[]) : null,
      lines,
    };
  });
}

function loadBaseline(): Record<string, OcrScore> {
  if (!fs.existsSync(BASELINE_PATH)) return {};
  return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));
}

// A baseline entry whose fixture is no longer graded (snapshot deleted, truth
// rewardText removed) would otherwise drop its floor without any failure.
function missingFloors(
  baseline: Record<string, OcrScore>,
  scores: Record<string, OcrScore>,
): string[] {
  return Object.keys(baseline)
    .filter((k) => !(k in scores))
    .map((k) => `${k}: has a baseline entry but was not graded (no snapshot or no truth rewardText)`);
}

describe("missingFloors", () => {
  const sc = { truthRows: 1, matched: 1, exactQty: 1, missed: 0, phantom: 0, truthUnparsed: 0 };
  it("reports a baseline entry that has no score", () => {
    expect(missingFloors({ a: sc, b: sc }, { a: sc })).toHaveLength(1);
    expect(missingFloors({ a: sc }, { a: sc })).toEqual([]);
  });
});

describe("scoreReplay", () => {
  it("scores the panel title alone as zero rows: parseLine rejects it", () => {
    // 'phantom only if parseLine accepts the title': it does not.
    const s = scoreReplay(["Runeshape Combinations"], ["1x Chaos Orb"]);
    expect(s.phantom).toBe(0);
    expect(s.matched).toBe(0);
    expect(s.missed).toBe(1);
  });

  it("repairs a misread quantity prefix before parsing, and matches once", () => {
    const s = scoreReplay(
      ["IX Chaos Orb", "1x Chaos Orb"],
      ["1x Chaos Orb", "2x Divine Orb"],
    );
    expect(s).toMatchObject({
      matched: 1,
      exactQty: 1,
      missed: 1,
      phantom: 1,
    });
  });

  it("counts a quantity mismatch as matched but not exact", () => {
    const s = scoreReplay(["3x Chaos Orb"], ["1x Chaos Orb"]);
    expect(s).toMatchObject({ matched: 1, exactQty: 0, phantom: 0 });
  });
});

describe("OCR golden replay", () => {
  const cases = loadCases();
  const baseline = loadBaseline();
  const scores: Record<string, OcrScore> = {};
  const skipped: string[] = [];

  it("replays every fixture and holds the recorded scores", () => {
    const rows: Record<string, string | number>[] = [];
    const failures: string[] = [];
    for (const c of cases) {
      if (!c.truthTexts || !c.lines) {
        skipped.push(c.name);
        continue;
      }
      const s = scoreReplay(c.lines, c.truthTexts);
      scores[c.name] = s;
      rows.push({
        fixture: c.name,
        truth: s.truthRows,
        matched: s.matched,
        exactQty: s.exactQty,
        missed: s.missed,
        phantom: s.phantom,
        truthUnparsed: s.truthUnparsed,
      });
      const prev = baseline[c.name];
      if (!prev) {
        failures.push(`${c.name}: no baseline entry`);
        continue;
      }
      if (s.matched < prev.matched)
        failures.push(`${c.name}: matched ${s.matched} < ${prev.matched}`);
      if (s.exactQty < prev.exactQty)
        failures.push(`${c.name}: exactQty ${s.exactQty} < ${prev.exactQty}`);
      if (s.phantom > prev.phantom)
        failures.push(`${c.name}: phantom ${s.phantom} > ${prev.phantom}`);
    }
    const sum = (k: keyof OcrScore) =>
      Object.values(scores).reduce((a, s) => a + s[k], 0);
    console.table(rows);
    console.log(
      `OCR replay totals: matched ${sum("matched")}/${sum("truthRows")}, ` +
        `exact qty ${sum("exactQty")}, phantom ${sum("phantom")}, ` +
        `truthUnparsed ${sum("truthUnparsed")}; skipped (no truth rewardText ` +
        `or no snapshot): ${skipped.length ? skipped.join(", ") : "none"}`,
    );

    failures.push(...missingFloors(baseline, scores));

    if (UPDATING) {
      fs.writeFileSync(
        BASELINE_PATH,
        JSON.stringify(scores, null, 2) + "\n",
      );
        console.log(`Re-recorded baseline: ${BASELINE_PATH}`);
      return;
    }
    expect(failures, "re-record with UPDATE_OCR_BASELINE=1").toEqual([]);
  });
});
