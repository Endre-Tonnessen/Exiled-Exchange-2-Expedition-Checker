// Derives ground-truth rows from reward TEXT plus our recipe table.
//
// Why: RuneHelper's captures come with text truth only (`rows=N`, then
// `qty=3 name="Chaos Orb"`). The rune cells of a row are fixed by the recipe, so
// they can be read off the table instead of dictated by eye. Nothing about the
// cage or the frame is derived: those are pixel facts the recipe does not know,
// and filling them from the detector would grade the code against itself.
//
// Matching is deliberately dumb (name after lowercasing and ' unification, plus
// quantity where the table keys on it). A row the table cannot resolve throws
// rather than guessing: a wrong rune label is worse than an absent one.
//
//   node main/specs/fixtures/tools/truth-from-recipes.ts <RH truth dir> <out dir>
//
// Erasable TypeScript only (Node strips the types; no enums, no parameter
// properties), and no local value imports, so this runs under plain `node`.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CombinationTable } from "../../../../renderer/src/web/expedition-check/rune-identity";
import type { GroundTruth, GroundTruthRow } from "../../support/fixtures";

export interface TextRow {
  qty: number;
  name: string;
}

function key(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .toLowerCase()
    .trim();
}

/** RuneHelper writes "Skill: Skyfall" / "Support: Healing Runes"; the table has the bare name. */
function stripKind(name: string): string {
  return name.replace(/^(skill|support):\s*/i, "");
}

export function truthFromTextRows(rows: TextRow[], table: CombinationTable): GroundTruthRow[] {
  return rows.map(({ qty, name }) => {
    // "Skill Level 20: Detonate Living" names the level, which picks between the
    // table's L0 and L20 entries. (Plain "Skill: X" carries none and stays ambiguous.)
    const lvl = name.match(/^skill level (\d+):\s*(.*)$/i);
    const level = lvl ? Number(lvl[1]) : null;
    const bare = lvl ? lvl[2] : stripKind(name);
    let pool = table.combinations.filter((c) => key(c.name) === key(bare) && (level === null || c.level === level));
    // A few table names carry the count themselves ("5x Random Currency").
    let countedInName = false;
    if (pool.length === 0) {
      pool = table.combinations.filter((c) => key(c.name) === key(`${qty}x ${bare}`));
      countedInName = pool.length > 0;
    }
    // Quantity only narrows where the table keys on it. A name whose entries
    // are all quantity 0 ("Sovereign Alloy") ignores it; one that has
    // quantities ("Regal Orb": 0, 2, 3) needs an exact entry, and a missing one
    // (qty 1) is a table gap, not something to round to a neighbour.
    // A counted name ("5x Random Currency") already carries its quantity; the field is 1 there, which
    // would otherwise reject every count but 1.
    if (!countedInName && pool.some((c) => (c.quantity ?? 0) > 0)) {
      pool = pool.filter((c) => c.quantity === qty);
    }
    if (pool.length === 0) throw new Error(`unknown: ${name} (qty ${qty})`.replace(/ \(qty \d+\)$/, (m) => (table.combinations.some((c) => key(c.name) === key(bare)) ? m : "")));
    if (pool.length > 1) throw new Error(`ambiguous: ${name}`);
    return {
      rewardText: `${qty}x ${name}`,
      cells: pool[0].runes.map((runeId) => ({ runeId })),
    };
  });
}

/** Parses one RuneHelper truth file: `rows=N` then `qty=3 name="Chaos Orb"` lines. */
export function parseRuneHelperTruth(text: string): { declaredRows: number; rows: TextRow[] } {
  let declaredRows = -1;
  const rows: TextRow[] = [];
  for (const line of text.split(/\r?\n/)) {
    const head = line.match(/^rows=(\d+)\s*$/);
    if (head) {
      declaredRows = Number(head[1]);
      continue;
    }
    const m = line.match(/^qty=(\d+)\s+name="(.*)"\s*$/);
    if (m) rows.push({ qty: Number(m[1]), name: m[2] });
  }
  return { declaredRows, rows };
}

function main(truthDir: string, outDir: string) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const table = JSON.parse(
    fs.readFileSync(path.join(here, "../../../../renderer/public/data/expedition/rune-combinations.json"), "utf8"),
  ) as CombinationTable;
  const failures: string[] = [];
  for (const width of fs.readdirSync(truthDir)) {
    const wDir = path.join(truthDir, width);
    if (!fs.statSync(wDir).isDirectory()) continue;
    fs.mkdirSync(path.join(outDir, width), { recursive: true });
    for (const file of fs.readdirSync(wDir).filter((f) => f.endsWith(".png.txt"))) {
      const base = file.replace(/\.png\.txt$/, "");
      const { declaredRows, rows } = parseRuneHelperTruth(fs.readFileSync(path.join(wDir, file), "utf8"));
      if (declaredRows !== rows.length) throw new Error(`${width}/${file}: rows=${declaredRows} but ${rows.length} lines`);
      const failed: string[] = [];
      const out: GroundTruthRow[] = rows.map((r) => {
        try {
          return truthFromTextRows([r], table)[0];
        } catch (e) {
          failed.push(`${r.qty}x ${r.name}: ${(e as Error).message}`);
          failures.push(`${width}/${base}: ${(e as Error).message}`);
          // No cells claimed: count the icons from the image by hand, then re-apply (a re-run starts these rows empty again).
          return { rewardText: `${r.qty}x ${r.name}`, cells: [] };
        }
      });
      const notes =
        "text truth from RuneHelper; cells from the recipe table, not dictated; cage and frame not dictated" +
        (failed.length ? `. Recipe lookup failed (${failed.join("; ")}): those rows have empty cells, one per icon counted by eye from the image, and no runeId.` : "");
      const gt: GroundTruth = {
        notes,
        source: `RuneHelper tests/data/en/truth/${width}/${file}`,
        image: `external/runehelper/${width}/${base}.png`,
        region: null,
        rows: out,
      };
      fs.writeFileSync(path.join(outDir, width, `${base}.json`), JSON.stringify(gt, null, 2) + "\n");
    }
  }
  for (const f of failures) console.log("FAILED", f);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [truthDir, outDir] = process.argv.slice(2);
  if (!truthDir || !outDir) {
    console.error("usage: node truth-from-recipes.ts <RuneHelper truth dir> <out dir>");
    process.exit(2);
  }
  main(truthDir, outDir);
}
