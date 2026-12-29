// Refreshes what each Expedition rune does (public/data/expedition/runes.json) and the
// runes' symbols (public/images/expedition/runes/) from poe2db.
//
//   node scripts/update-runes.mjs            fetch, check, show the changes, write
//   node scripts/update-runes.mjs --dry-run  same, without writing
//   node scripts/update-runes.mjs --from-file page.html   parse a saved copy; no symbols
//
// Our own plain wording is in rune-texts.json, written by hand and never touched here. When a
// text below changes, specs/expedition-check/runes-data.test.ts fails until it's been reread.
//
// It refuses to write anything that fails checkRunes().

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { KNOWN_RUNES } from "./rune-ids.mjs";
import { decodeEntities, fromFileArg } from "./update-rune-combinations.mjs";

export const SOURCE_URL = "https://poe2db.tw/us/Verisium_Remnant";
const SYMBOL_HOST = "https://cdn.poe2db.tw/";

// poe2db lists Bait with the Power rune's text and symbol, so nothing is known about it.
const MAY_LACK_TEXT = "bait";

// The image's name ends in the rune's name, which shows when the page mixes two up. The game
// files call Volcanic "Gasp".
const SYMBOL_NAME = { volcanic: "gasp" };

/**
 * @typedef {object} RuneFact
 * @property {string} id
 * @property {string | null} symbol the image's address
 * @property {string[] | null} normal the game's text, line by line
 * @property {string[] | null} power the same with a Power rune on the Remnant
 */

const CARD = '<div class="d-flex border-top rounded">';

/** The element starting at `start`, up to its own closing tag: the page's footer follows the
 * last rune without anything else to tell them apart. */
function divAt(html, start) {
  let depth = 0;
  const tags = /<div\b|<\/div>/g;
  tags.lastIndex = start;
  for (let m; (m = tags.exec(html));) {
    depth += m[0] === "</div>" ? -1 : 1;
    if (depth === 0) return html.slice(start, tags.lastIndex);
  }
  throw new Error("unclosed rune card - page layout changed?");
}

/** The game's own markup is <rgb(1,2,3)>{text}, so tags and braces both go. */
function linesOf(html) {
  return decodeEntities(
    html.replace(/<br\s*\/?>|<\/?div\b[^>]*>/g, "\n").replace(/<[^>]*>/g, ""),
  )
    .replace(/[{}>]/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const idOf = (name) => name.trim().toLowerCase();

/**
 * Parses the page's "Monster Runes" tab, sorted by id.
 * @param {string} html
 * @returns {RuneFact[]}
 */
export function parseMonsterRunes(html) {
  const tab = html.indexOf('<div id="MonsterRunes"');
  if (tab === -1)
    throw new Error("MonsterRunes tab not found - page layout changed?");

  const out = [];
  for (
    let at = html.indexOf(CARD, tab);
    at !== -1;
    at = html.indexOf(CARD, at + 1)
  ) {
    const card = divAt(html, at);
    const heading = idOf(card.match(/ms-2">([^<]*)/)?.[1] ?? "");
    const normalAt = card.indexOf("Normal: ");
    const powerAt = card.indexOf("Power: ", normalAt);
    const text = (from, to) => linesOf(card.slice(from, to));
    const normal =
      normalAt === -1 || powerAt === -1
        ? null
        : text(normalAt + "Normal: ".length, powerAt);
    const power =
      powerAt === -1 ? null : text(powerAt + "Power: ".length, undefined);
    const symbol = card.match(/<img[^>]*\bsrc="([^"]+)"/)?.[1] ?? null;

    // The text's first line names the rune. It is right where the heading is not (the card
    // headed "Gasp" is Volcanic), but a heading that is a rune of its own wins: then the
    // text and symbol were borrowed from the other rune (Bait has Power's).
    const title = idOf(normal?.[0]?.replace(/ Rune$/, "") ?? "");
    if (KNOWN_RUNES.has(heading) && KNOWN_RUNES.has(title) && heading !== title)
      out.push({ id: heading, symbol: null, normal: null, power: null });
    else
      out.push({
        id: KNOWN_RUNES.has(heading) ? heading : title || heading,
        symbol,
        normal,
        power,
      });
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}

/**
 * Returns a list of problems; empty means the runes are fit to ship.
 * @param {RuneFact[]} runes
 * @returns {string[]}
 */
export function checkRunes(runes) {
  const problems = [];
  const seen = new Set();
  for (const { id, symbol, normal, power } of runes) {
    if (!KNOWN_RUNES.has(id)) problems.push(`${id}: unknown rune`);
    if (seen.has(id)) problems.push(`${id}: listed twice`);
    seen.add(id);
    if (id === MAY_LACK_TEXT && !symbol && !normal && !power) continue;
    // Title, "Monsters gain:" and at least one effect.
    if (!normal || normal.length < 3) problems.push(`${id}: no normal text`);
    if (!power || power.length < 3) problems.push(`${id}: no Power text`);
    else if (normal && power[0] !== normal[0])
      problems.push(`${id}: its Power text is titled "${power[0]}"`);
    if (
      [...(normal ?? []), ...(power ?? [])].some((l) =>
        /^(Player|Normal|Power):/.test(l),
      )
    )
      problems.push(`${id}: text from another part of the card`);
    if (!symbol?.startsWith(SYMBOL_HOST) || !symbol.endsWith(".webp"))
      problems.push(`${id}: no usable symbol (${symbol})`);
    else if (
      ![id, SYMBOL_NAME[id] ?? id].some((n) =>
        symbol.toLowerCase().endsWith(`${n}.webp`),
      )
    )
      problems.push(`${id}: symbol of another rune (${symbol})`);
  }
  for (const id of KNOWN_RUNES)
    if (!seen.has(id)) problems.push(`${id}: missing`);
  return problems;
}

/**
 * @param {Pick<RuneFact, "id" | "normal" | "power">[]} before
 * @param {Pick<RuneFact, "id" | "normal" | "power">[]} after
 */
export function diffRunes(before, after) {
  const old = new Map(before.map((r) => [r.id, r]));
  const fresh = new Map(after.map((r) => [r.id, r]));
  const changed = [];
  for (const [id, now] of fresh) {
    const was = old.get(id);
    if (!was) continue;
    const parts = [];
    for (const [key, label] of /** @type {const} */ ([
      ["normal", "Normal"],
      ["power", "With Power"],
    ])) {
      const [a, b] = [was[key] ?? [], now[key] ?? []];
      if (JSON.stringify(a) === JSON.stringify(b)) continue;
      const gone = a.filter((l) => !b.includes(l)).map((l) => `    - ${l}`);
      const added = b.filter((l) => !a.includes(l)).map((l) => `    + ${l}`);
      parts.push(`  ${label}`, ...gone, ...added);
    }
    if (parts.length) changed.push([id, ...parts].join("\n"));
  }
  return {
    added: [...fresh.keys()].filter((id) => !old.has(id)),
    removed: [...old.keys()].filter((id) => !fresh.has(id)),
    changed,
  };
}

/** @param {Buffer} bytes */
export function isWebp(bytes) {
  return (
    bytes.toString("latin1", 0, 4) === "RIFF" &&
    bytes.toString("latin1", 8, 12) === "WEBP"
  );
}

async function download(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (rune data refresh)" },
  });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** @param {string} path */
function readIfThere(path) {
  try {
    return readFileSync(path);
  } catch {
    return null;
  }
}

async function main(args) {
  const here = dirname(fileURLToPath(import.meta.url));
  const target = resolve(here, "../public/data/expedition/runes.json");
  const symbolDir = resolve(here, "../public/images/expedition/runes");
  const fromFile = fromFileArg(args);

  const html = fromFile
    ? readFileSync(fromFile, "utf8")
    : (await download(SOURCE_URL)).toString("utf8");
  const runes = parseMonsterRunes(html);

  const oldFile = readIfThere(target);
  const old = oldFile ? JSON.parse(oldFile.toString("utf8")).runes : [];
  const { added, removed, changed } = diffRunes(old, runes);
  console.log(`${old.length} -> ${runes.length} runes`);
  for (const id of added) console.log(`+ ${id}`);
  for (const id of removed) console.log(`- ${id}`);
  for (const text of changed) console.log(`~ ${text}`);

  const problems = checkRunes(runes);
  if (problems.length) {
    console.error(
      `Not written - ${problems.length} problem(s):\n  ${problems.join("\n  ")}`,
    );
    process.exitCode = 1;
    return;
  }

  // Every download is done and checked before the first write.
  /** @type {Array<{ path: string, bytes: Buffer }>} */
  const newSymbols = [];
  /** @type {string[]} */
  let oldSymbols = [];
  if (fromFile) {
    console.log("Symbols not checked: --from-file reads the texts only.");
  } else {
    const wanted = new Set();
    for (const { id, symbol } of runes) {
      if (!symbol) continue;
      const bytes = await download(symbol);
      if (!isWebp(bytes)) throw new Error(`${symbol}: not a WebP image`);
      const path = resolve(symbolDir, `${id}.webp`);
      wanted.add(`${id}.webp`);
      if (!readIfThere(path)?.equals(bytes)) {
        newSymbols.push({ path, bytes });
        console.log(`symbol: ${id}`);
      }
    }
    if (existsSync(symbolDir))
      oldSymbols = readdirSync(symbolDir).filter((name) => !wanted.has(name));
    for (const name of oldSymbols)
      console.log(`symbol no longer used: ${name}`);
  }

  const textChanges = added.length + removed.length + changed.length > 0;
  if (!textChanges && !newSymbols.length && !oldSymbols.length) {
    console.log("No changes; files left as they are.");
    return;
  }
  if (args.includes("--dry-run")) return;

  if (textChanges) {
    const data = {
      source: SOURCE_URL,
      fetchedUtc: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      runes: runes.map(({ id, normal, power }) => ({ id, normal, power })),
    };
    writeFileSync(target, `${JSON.stringify(data, null, 2)}\n`);
    console.log(`Wrote ${target}`);
  }
  mkdirSync(symbolDir, { recursive: true });
  for (const { path, bytes } of newSymbols) writeFileSync(path, bytes);
  for (const name of oldSymbols) rmSync(resolve(symbolDir, name));
  if (newSymbols.length + oldSymbols.length > 0)
    console.log(`Updated ${symbolDir}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
