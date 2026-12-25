import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { distance } from "fastest-levenshtein";
import { normalize, parseLine } from "@/web/expedition-check/parsing";
import { priceKeyForRow } from "@/web/expedition-check/price-key";
import type { CombinationTable } from "@/web/expedition-check/rune-identity";
import { splitRowQuantity } from "@/web/expedition-check/row-text";
import {
  FIXTURES,
  TRUTH_DIR,
  loadCombinationTable,
  loadOcrSnapshot,
  loadTruth,
  matchLinesToTruth,
  parseSnapshotLines,
  repairLines,
  walk,
} from "./replay-support";

// Grades the price key (price-key.ts) on the recorded Windows OCR snapshots:
// for each reward row of the ground truth (`rows[].rewardText`), does the OCR
// line ask the feed for the same item as the truth text does?
//   right  same key
//   wrong  another real reward's key, so another item's price would show
//   lost   no key, or one that names no reward, or no line at all: "?"
// The truth key comes from the truth text through the same priceKeyForRow. A
// truth row without a key of its own (a generic "Skill: ..." gem) is not
// graded. The truth is never filled from our output.
//
// Pairing, in two stages. First matchLinesToTruth (identical parsed name), as
// ocr-replay.test.ts does. That alone never pairs a misread name, so damaged
// reads would reach no score: the leftover lines and truth rows are then paired
// by parsed-name similarity (Levenshtein, best pair first, at least 0.5). Both
// stages see only the OCR text and the truth text, never a price path's output,
// and a pairing is never adjusted to improve a score.
//
// The score is golden (price-key-baseline.json); the test fails if right drops,
// wrong rises or the number of graded rows changes.
//
//   UPDATE_PRICE_KEY_BASELINE=1 npx --no -- vitest run specs/expedition-check/price-key-replay
//
// re-records after an improvement (or a new fixture).

const BASELINE_PATH = path.join(FIXTURES, "price-key-baseline.json");
const UPDATING = process.env.UPDATE_PRICE_KEY_BASELINE === "1";
const MIN_SIMILARITY = 0.5;

interface PriceKeyScore {
  /** Truth rows with a key of their own; the denominator. */
  truthRows: number;
  right: number;
  wrong: number;
  lost: number;
}

/** Per truth text, the OCR line paired with it, or null. */
function pairLines(
  lineTexts: string[],
  truthTexts: string[],
): (string | null)[] {
  const raw = repairLines(lineTexts).filter((t) => parseLine(t) !== null);
  const parsed = parseSnapshotLines(lineTexts);
  const truthParsed = truthTexts.map((t) => parseLine(t));
  const paired: (string | null)[] = truthTexts.map(() => null);
  const usedLines = new Set<number>();
  const pair = (truth: number, line: number) => {
    paired[truth] = raw[line];
    usedLines.add(line);
  };

  matchLinesToTruth(parsed, truthParsed).forEach((truth, line) => {
    if (truth >= 0) pair(truth, line);
  });

  const candidates: { score: number; truth: number; line: number }[] = [];
  truthTexts.forEach((text, truth) => {
    if (paired[truth] !== null) return;
    const name = truthParsed[truth]?.name ?? normalize(text);
    parsed.forEach((row, line) => {
      if (usedLines.has(line)) return;
      const longest = Math.max(name.length, row.name.length);
      const score = 1 - distance(name, row.name) / longest;
      if (score >= MIN_SIMILARITY) candidates.push({ score, truth, line });
    });
  });
  candidates.sort((a, b) => b.score - a.score);
  for (const c of candidates) {
    if (paired[c.truth] === null && !usedLines.has(c.line)) {
      pair(c.truth, c.line);
    }
  }
  return paired;
}

function keyOf(table: CombinationTable, text: string): string | null {
  const key = priceKeyForRow(table, text);
  return key.status === "unpriceable" ? null : key.key;
}

function scoreFixtures(): PriceKeyScore {
  const table = loadCombinationTable();
  const rewardKeys = new Set(
    table.combinations.map((c) => normalize(splitRowQuantity(c.name).rest)),
  );
  // The table names only some gem levels; every level is a real reward.
  const isReward = (key: string) =>
    rewardKeys.has(key) ||
    /^uncut (skill|spirit|support) gem level \d+$/.test(key);

  const score = { truthRows: 0, right: 0, wrong: 0, lost: 0 };
  for (const name of walk(TRUTH_DIR)) {
    const truth = loadTruth(name);
    const texts = (truth.rows ?? []).flatMap((r) =>
      r.rewardText ? [r.rewardText] : [],
    );
    const snapshot = loadOcrSnapshot(truth.image);
    if (!snapshot || texts.length === 0) continue;
    const lines = pairLines(
      snapshot.lines.map((l) => l.text),
      texts,
    );
    texts.forEach((text, i) => {
      const want = keyOf(table, text);
      if (want === null) return;
      const line = lines[i];
      const got = line === null ? null : keyOf(table, line);
      score.truthRows++;
      if (got === want) score.right++;
      else if (got !== null && isReward(got)) score.wrong++;
      else score.lost++;
    });
  }
  return score;
}

describe("price key golden replay", () => {
  it("holds the recorded score over every fixture", () => {
    const score = scoreFixtures();
    console.log(
      `Price key replay: right ${score.right}/${score.truthRows}, ` +
        `wrong ${score.wrong}, lost ${score.lost}`,
    );

    if (UPDATING) {
      fs.writeFileSync(BASELINE_PATH, JSON.stringify(score, null, 2) + "\n");
      console.log(`Re-recorded baseline: ${BASELINE_PATH}`);
      return;
    }
    expect(
      fs.existsSync(BASELINE_PATH),
      "record with UPDATE_PRICE_KEY_BASELINE=1",
    ).toBe(true);
    const baseline: PriceKeyScore = JSON.parse(
      fs.readFileSync(BASELINE_PATH, "utf8"),
    );
    const hint = "re-record with UPDATE_PRICE_KEY_BASELINE=1";
    // A row that loses its truth key would leave the score without failing it.
    expect(score.truthRows, hint).toBe(baseline.truthRows);
    expect(score.right, hint).toBeGreaterThanOrEqual(baseline.right);
    expect(score.wrong, hint).toBeLessThanOrEqual(baseline.wrong);
  });
});
