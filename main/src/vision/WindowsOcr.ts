// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import { execFile } from "child_process";
import { nativeImage } from "electron";
import { promises as fs } from "fs";
import * as os from "os";
import * as path from "path";
import * as crypto from "crypto";
import { cropImageFraction, FractionRect, ImageData } from "./utils";
import { normalizeQuantityPrefix } from "./ocr-text-repair";
import { escapeControlChars } from "./ocr-json";

export interface ExpeditionOcrLine {
  text: string;
  /** top of this line's bounding box, as a fraction (0-1) of the cropped region's
   * height - lets the renderer position a price next to this exact row instead of
   * in a separate stacked list. */
  y: number;
  /** this line's bounding box height, as a fraction (0-1) of the cropped region's
   * height. */
  height: number;
}

export interface ExpeditionOcrResult {
  elapsed: number;
  lines: ExpeditionOcrLine[];
  /** Display name of the OCR engine's language, as the bridge reports it. */
  engineLanguage?: string;
}

interface WindowsOcrWord {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WindowsOcrLine {
  text: string;
  words: WindowsOcrWord[];
}

interface WindowsOcrResponse {
  ok: boolean;
  error?: string;
  engineLanguage?: string;
  lines?: WindowsOcrLine[];
}

// Windows' own OCR engine (Windows.Media.Ocr - the same engine behind PowerToys'
// Text Extractor), reached via a spawned PowerShell/WinRT bridge since there's no
// Node/Electron API for it. Replaced the previous Tesseract.js/OpenCV.js pipeline
// entirely (see git history for that version, and EXPEDITION_CHECK.md for why):
// validated in ocr-playground/ against every real capture available, it read every
// item name correctly - including ones Tesseract's confidence scoring couldn't
// safely separate from icon-glyph noise - and produced zero garbage text from the
// icon glyphs themselves, at a few ms per call with no preprocessing whatsoever.
//
// No worker thread involved (unlike rune detection, which runs OpenCV.js on the
// vision worker): spawning a subprocess is already
// asynchronous/non-blocking, so there's no heavy synchronous computation here to
// keep off Electron's main thread.
//
// Packaged builds: __dirname is inside app.asar, which Electron's patched fs can
// read but a spawned powershell.exe cannot, and electron-builder.yml used to pack
// only main.js and vision.js, so the script wasn't in installed builds at all. The
// price check worked in dev and failed in every installed build (found by the
// 2026-12-10 docs audit, not yet reproduced in an installed build). The script is
// now asarUnpack'd into app.asar.unpacked/, and this maps the asar path onto it.
// Only a whole path segment named "app.asar" is replaced: a folder such as
// "my-app.asar-stuff" must stay as it is.
export function resolveOcrScriptPath(dir: string): string {
  const unpacked = dir.replace(/([\\/])app\.asar(?=[\\/]|$)/, "$1app.asar.unpacked");
  return path.join(unpacked, "windows-ocr-recognize.ps1");
}

const SCRIPT_PATH = resolveOcrScriptPath(__dirname);

// Full path, not a bare "powershell.exe": Windows searches the current directory
// (and every earlier PATH entry) for a bare name first, so a planted
// powershell.exe there would run on every price check (security review
// 2026-12-10, FINDINGS S1).
const POWERSHELL_PATH = path.join(
  process.env.SystemRoot ?? "C:\\Windows",
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe",
);

/**
 * The script's JSON, or an error that says why there is none. Output alone proves nothing:
 * when the script is missing, PowerShell prints its banner to stdout and the reason to
 * stderr, and parsing the banner hid that reason (FINDINGS R63).
 */
export function bridgeReply(stdout: string, stderr: string, err: Error | null): string {
  if (stdout.trimStart().startsWith("{")) return stdout;
  throw new Error(stderr.trim() || (err ? String(err) : stdout.trim() || "no output"));
}

async function runPowerShell(imagePath: string): Promise<string> {
  return await new Promise((resolve, reject) => {
    execFile(
      POWERSHELL_PATH,
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", SCRIPT_PATH, imagePath],
      // A hung subprocess must not be able to wedge future OCR calls for the rest
      // of the session - this runs unattended for as long as the app is open,
      // unlike the playground's short-lived dev server.
      { maxBuffer: 10 * 1024 * 1024, timeout: 15_000 },
      (err, stdout, stderr) => {
        try {
          resolve(bridgeReply(stdout, stderr, err));
        } catch (e) {
          reject(e);
        }
      },
    );
  });
}

export async function ocrExpeditionPanel(
  screenshot: ImageData,
  rect: FractionRect,
): Promise<ExpeditionOcrResult> {
  const start = performance.now();
  const cropped = cropImageFraction(screenshot, rect);

  // Native screenshots are BGRA (the old ExpeditionOcr.ts made the same
  // assumption) - nativeImage.createFromBitmap expects exactly that on
  // little-endian systems, so no channel reordering is needed.
  const image = nativeImage.createFromBitmap(Buffer.from(cropped.data), {
    width: cropped.width,
    height: cropped.height,
  });
  const pngBuffer = image.toPNG();

  const id = crypto.randomUUID();
  const imagePath = path.join(os.tmpdir(), `tonna-expedition-ocr-${id}.png`);

  try {
    await fs.writeFile(imagePath, pngBuffer);
    const stdout = await runPowerShell(imagePath);
    const result: WindowsOcrResponse = JSON.parse(escapeControlChars(stdout));
    if (!result.ok) {
      throw new Error(result.error ?? "Unknown error from Windows OCR bridge");
    }

    // result.text (OcrResult.Text) joins every line with a space, discarding row
    // boundaries - use the per-line array instead (see ocr-playground/app.js's
    // fix for the same bug, found first there).
    const lines: ExpeditionOcrLine[] = (result.lines ?? [])
      .map((line) => {
        const text = normalizeQuantityPrefix(line.text.trim());
        // A line's own bounding box isn't exposed separately by this API - derive
        // it from the union of its words' boxes instead.
        const top = Math.min(...line.words.map((w) => w.y));
        const bottom = Math.max(...line.words.map((w) => w.y + w.height));
        return {
          text,
          y: top / cropped.height,
          height: (bottom - top) / cropped.height,
        };
      })
      .filter((line) => line.text.length > 0);

    return {
      elapsed: performance.now() - start,
      lines,
      engineLanguage:
        typeof result.engineLanguage === "string"
          ? result.engineLanguage
          : undefined,
    };
  } finally {
    fs.unlink(imagePath).catch(() => {});
  }
}
