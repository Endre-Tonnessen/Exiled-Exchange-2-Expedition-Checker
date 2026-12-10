// Refreshes public/data/expedition/rune-combinations.json from poe2db.
//
//   node scripts/update-rune-combinations.mjs            fetch, check, show the diff, write
//   node scripts/update-rune-combinations.mjs --dry-run  same, without writing
//   node scripts/update-rune-combinations.mjs --from-file page.html   parse a saved copy
//
// Why it exists: the table used to be a copy of RuneshapePriceChecker's file,
// which was 8 recipes short of poe2db's 322 (audit row R-1), and nothing here
// could re-scrape it. The ideas (read the "(Level N)" / "xN" suffix after the
// reward link; keep the runes in page order) follow that tool's
// scripts/update-rune-combinations.ps1 (MIT, credited in the data README); the
// code is our own. Node only, no dependencies: the page is regular enough that
// splitting on its card markup is simpler than pulling in an HTML parser.
//
// It refuses to write a result that fails checkCombinations(), the same checks
// specs/expedition-check/rune-combinations-data.test.ts runs on the shipped file.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SOURCE_URL = "https://poe2db.tw/Runeshape_Combinations";

// Every rune id poe2db's recipes used on 2026-12-10. A new id fails the checks
// on purpose: it means GGG added a rune (or the page changed), and someone
// should look before the table ships. Add it here once it's understood.
export const KNOWN_RUNES = new Set([
  "adaptive",
  "arcane",
  "bait",
  "bloodletting",
  "bond",
  "celestial",
  "cold",
  "cyclonic",
  "death",
  "earth",
  "electrocuting",
  "fire",
  "life",
  "lightning",
  "momentum",
  "moon",
  "oath",
  "opulent",
  "power",
  "prismatic",
  "protective",
  "rage",
  "rebirth",
  "sky",
  "soul",
  "stone",
  "tempest",
  "tidal",
  "time",
  "toxic",
  "vision",
  "volcanic",
  "ward",
  "wisdom",
]);

// poe2db's header count on 2026-12-10. A refresh may grow past it; shrinking
// below it means the scrape lost rows, which is how the old table went wrong.
export const MIN_RECIPES = 322;

/** Returns a list of problems; empty means the table is fit to ship. */
export function checkCombinations(table, { minCount = MIN_RECIPES } = {}) {
  const problems = [];
  if (!table?.source) problems.push("missing source");
  if (!table?.fetchedUtc) problems.push("missing fetchedUtc");
  const combos = Array.isArray(table?.combinations) ? table.combinations : [];
  if (combos.length < minCount) {
    problems.push(
      `only ${combos.length} recipes, expected at least ${minCount}`,
    );
  }
  const seen = new Map();
  for (const c of combos) {
    const label = c?.name || JSON.stringify(c);
    if (!c?.name) problems.push(`recipe has no name: ${label}`);
    const runes = Array.isArray(c?.runes) ? c.runes : [];
    if (runes.length < 2 || runes.length > 10) {
      problems.push(`${label}: has ${runes.length} runes, expected 2-10 runes`);
    }
    for (const r of runes) {
      if (!KNOWN_RUNES.has(r)) problems.push(`${label}: unknown rune "${r}"`);
    }
    if (c?.quantity !== undefined && !(c.quantity >= 1)) {
      problems.push(`${label}: quantity ${c.quantity}, expected 1 or more`);
    }
    // Only exact duplicates are an error. Different rewards sharing one rune
    // sequence is normal in the game (every Thaumaturgic Flux level, Unique
    // Gloves/Boots, ...) and harmless here: identity resolution only needs the
    // rune at each position, which those agree on.
    const key = `${c?.name}|${c?.level}|${c?.quantity}|${runes.join(",")}`;
    if (seen.has(key)) {
      problems.push(
        `${label}: duplicate recipe (same name, level, quantity and runes)`,
      );
    } else {
      seen.set(key, label);
    }
  }
  return problems;
}

function decodeEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCharCode(parseInt(n, 16)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

const textOf = (html) =>
  decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/**
 * Parses the page's main tab ("Runeshape Combinations", every recipe). The
 * per-category tabs after it repeat the same recipes and are skipped.
 */
export function parseRuneshapePage(html) {
  const start = html.indexOf('<div id="RuneshapeCombinations"');
  if (start === -1)
    throw new Error(
      "RuneshapeCombinations tab not found - page layout changed?",
    );
  const next = html.indexOf('class="tab-pane', start + 40);
  const tab = html.slice(
    start,
    next === -1 ? undefined : html.lastIndexOf("<div", next),
  );

  const out = [];
  for (const card of tab
    .split('<div class="d-flex border-top rounded">')
    .slice(1)) {
    const tierAt = card.indexOf('<span class="default small">');
    const spanAt = card.lastIndexOf("<span>", tierAt);
    if (tierAt === -1 || spanAt === -1)
      throw new Error(`unrecognised card: ${textOf(card).slice(0, 80)}`);
    // Up to the tier span, not the first "</span>": unique rewards nest one
    // ("<span><span class="KeywordPopups">Unique</span> Ring</span>").
    const nameSpan = card
      .slice(spanAt + "<span>".length, tierAt)
      .replace(/<\/span>\s*$/, "");
    const tier = textOf(card.slice(tierAt, card.indexOf("</span>", tierAt)));

    // Usually "<a ...>Name</a> (Level 20)" or "<a ...>Name</a> x6"; a few rewards
    // ("5x Random Currency") have no page and so no link - the name is the text.
    // A level inside the link text ("Uncut Skill Gem (Level 19)") stays part of
    // the name, as in the table this replaced; rune-identity strips it either way.
    const link = nameSpan.match(/<a\b[^>]*>([\s\S]*?)<\/a>([\s\S]*)$/);
    const name = textOf(link ? link[1] : nameSpan);
    const suffix = link ? textOf(link[2]) : "";
    const level = Number(suffix.match(/\(Level (\d+)\)/)?.[1] ?? 0);
    // poe2db prints "xN" only for stacks. A single item has no suffix and is 1:
    // the panel reads "1x Regal Orb", which a stored 0 could never match.
    const quantity = Number(suffix.match(/\bx(\d+)\b/)?.[1] ?? 1);

    // Rune icons all live under .../Expedition/Remnant/; the reward link and
    // the price link don't, so this can't pick up a reward that is itself a rune.
    const runes = [
      ...card
        .slice(tierAt)
        .matchAll(/<a href="([^"]+)"><img[^>]*\/Expedition\/Remnant\//g),
    ].map((m) =>
      m[1]
        .split("/")
        .pop()
        .replace(/_Rune$/, "")
        .toLowerCase(),
    );
    out.push({ name, level, quantity, tier, runes });
  }
  return out;
}

const byName = new Intl.Collator("en", { sensitivity: "base" });
export function sortCombinations(combos) {
  return [...combos].sort(
    (a, b) =>
      byName.compare(a.name, b.name) ||
      a.level - b.level ||
      a.quantity - b.quantity,
  );
}

// One recipe per line, matching the file's existing layout so refresh diffs stay readable.
export function formatTable(table) {
  const line = (c) =>
    `    { "name": ${JSON.stringify(c.name)}, "level": ${c.level}, "quantity": ${c.quantity}, ` +
    `"tier": ${JSON.stringify(c.tier)}, "runes": [${c.runes.map((r) => JSON.stringify(r)).join(", ")}] }`;
  return (
    `{\n  "source": ${JSON.stringify(table.source)},\n  "fetchedUtc": ${JSON.stringify(table.fetchedUtc)},\n` +
    `  "combinations": [\n${table.combinations.map(line).join(",\n")}\n  ]\n}\n`
  );
}

function diff(oldCombos, newCombos) {
  const id = (c) =>
    `${c.name} | level ${c.level} | x${c.quantity} | ${c.runes.join(",")}`;
  const before = new Map(oldCombos.map((c) => [id(c), c]));
  const after = new Map(newCombos.map((c) => [id(c), c]));
  const added = [...after.keys()].filter((k) => !before.has(k));
  const removed = [...before.keys()].filter((k) => !after.has(k));
  const retiered = [...after.keys()]
    .filter((k) => before.has(k) && before.get(k).tier !== after.get(k).tier)
    .map((k) => `${k}: ${before.get(k).tier} -> ${after.get(k).tier}`);
  return { added, removed, retiered };
}

async function main(args) {
  const here = dirname(fileURLToPath(import.meta.url));
  const target = resolve(
    here,
    "../public/data/expedition/rune-combinations.json",
  );
  const fromFile = args.includes("--from-file")
    ? args[args.indexOf("--from-file") + 1]
    : null;

  let html;
  if (fromFile) {
    html = readFileSync(fromFile, "utf8");
  } else {
    const res = await fetch(SOURCE_URL, {
      headers: { "User-Agent": "Mozilla/5.0 (rune recipe refresh)" },
    });
    if (!res.ok) throw new Error(`${SOURCE_URL}: HTTP ${res.status}`);
    html = await res.text();
  }

  const fresh = {
    source: SOURCE_URL,
    fetchedUtc: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    combinations: sortCombinations(parseRuneshapePage(html)),
  };
  const old = JSON.parse(readFileSync(target, "utf8"));
  const { added, removed, retiered } = diff(
    old.combinations,
    fresh.combinations,
  );
  console.log(
    `${old.combinations.length} -> ${fresh.combinations.length} recipes`,
  );
  for (const k of added) console.log(`+ ${k}`);
  for (const k of removed) console.log(`- ${k}`);
  for (const k of retiered) console.log(`~ ${k}`);

  const problems = checkCombinations(fresh);
  if (problems.length) {
    console.error(
      `Not written - ${problems.length} problem(s):\n  ${problems.join("\n  ")}`,
    );
    process.exitCode = 1;
    return;
  }
  if (!added.length && !removed.length && !retiered.length) {
    console.log("No recipe changes; file left as is.");
    return;
  }
  if (args.includes("--dry-run")) return;
  writeFileSync(target, formatTable(fresh));
  console.log(`Wrote ${target}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
