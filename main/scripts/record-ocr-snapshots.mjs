// Records Windows OCR output for every fixture image as committed snapshots under
// main/specs/fixtures/ocr/, so tests can replay OCR without Windows or the game.
//
// Run from the repo root:  node main/scripts/record-ocr-snapshots.mjs
//
// Mirrors WindowsOcr.ts: the same powershell.exe arguments and 15 s timeout, the
// image passed unscaled (production passes the calibrated crop). The bridge's raw
// `lines` are stored untouched: normalizeQuantityPrefix is NOT applied, so a replay
// runs the repair itself and a change to it is visible in the tests.
//
// Windows-only. The language comes from the user profile (TryCreateFromUserProfileLanguages),
// so the script refuses to record anything but English: a non-English snapshot would
// silently poison every replay test.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const mainDir = resolve(here, "..");
const imagesDir = join(mainDir, "specs", "fixtures", "images");
const outDir = join(mainDir, "specs", "fixtures", "ocr");
const bridge = join(mainDir, "src", "vision", "windows-ocr-recognize.ps1");
const IMAGE_EXT = /\.(png|bmp)$/i;
// Full path, as in WindowsOcr.ts: a bare name is looked up in the current
// directory first.
const POWERSHELL = join(
  process.env.SystemRoot ?? "C:\\Windows",
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe",
);

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  /** @type {string[]} */
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...walk(full));
    else if (IMAGE_EXT.test(entry.name)) found.push(full);
  }
  return found.sort();
}

async function windowsBuild() {
  // CurrentBuild.UBR, e.g. 26300.1234; read from the registry, not the environment.
  const { stdout } = await execFileAsync(POWERSHELL, [
    "-NoProfile",
    "-Command",
    "$k = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion'; \"$($k.CurrentBuild).$($k.UBR)\"",
  ], { timeout: 15_000 });
  return stdout.trim();
}

/** @param {string} imagePath */
async function recognize(imagePath) {
  let stdout;
  try {
    ({ stdout } = await execFileAsync(
      POWERSHELL,
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", bridge, imagePath],
      { maxBuffer: 10 * 1024 * 1024, timeout: 15_000 },
    ));
  } catch (err) {
    // The bridge exits 1 on failure but still prints {ok:false,error} to stdout.
    stdout = /** @type {{ stdout?: string }} */ (err).stdout;
    if (!stdout || !stdout.trim()) throw err;
  }
  // PowerShell 5.1 ConvertTo-Json does not escape C0 control characters: on
  // external/exile-appraiser/runeshape-runes-en-03.png the stdout holds raw BEL
  // (0x07) inside JSON strings and JSON.parse throws. Escape them (keeping \t \n \r
  // as they are, which only appear between tokens) so the snapshot preserves the
  // character the engine returned. Production's bare JSON.parse is fixed separately.
  stdout = stdout.replace(
    // eslint-disable-next-line no-control-regex -- matching control characters is the point
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,
    (/** @type {string} */ c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );
  return JSON.parse(stdout);
}

// CRLF normalised to LF: a checkout with core.autocrlf has a CRLF working copy, so
// hashing raw bytes gives a different value than the committed (LF) blob. This
// way the hash equals `git cat-file -p HEAD:<path> | sha256sum` on any checkout.
const bridgeSha256 = createHash("sha256")
  .update(readFileSync(bridge, "utf8").replace(/\r\n/g, "\n"))
  .digest("hex");
const build = await windowsBuild();
const recordedUtc = new Date().toISOString();
const images = walk(imagesDir);
const failures = [];
const counts = [];
let language;

for (const image of images) {
  const rel = relative(imagesDir, image).split("\\").join("/");
  const result = await recognize(image);
  if (!result.ok) {
    failures.push(`${rel}: ${result.error}`);
    continue;
  }
  language ??= result.engineLanguage;
  if (!/^English/i.test(result.engineLanguage) || result.engineLanguage !== language) {
    throw new Error(
      `${rel}: OCR engine language is "${result.engineLanguage}", expected English; refusing to record`,
    );
  }
  const snapshot = {
    schema: 1,
    image: rel,
    width: result.imageWidth,
    height: result.imageHeight,
    recordedUtc,
    windowsBuild: build,
    engineLanguage: result.engineLanguage,
    bridgeSha256,
    lines: result.lines,
  };
  const out = join(outDir, `${rel}.ocr.json`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(snapshot, null, 1) + "\n");
  counts.push([rel, result.lines.length]);
}

for (const [rel, n] of counts) console.log(`${String(n).padStart(4)}  ${rel}`);
console.log(
  `\n${counts.length}/${images.length} snapshots, language "${language}", Windows build ${build}`,
);
if (failures.length) {
  console.error(`\nFAILED (${failures.length}):\n${failures.join("\n")}`);
  process.exit(1);
}
