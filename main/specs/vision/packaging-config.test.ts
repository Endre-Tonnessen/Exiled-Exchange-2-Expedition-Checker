// Guards the electron-builder config (REVIEW Tier 1 #7). Two packaging misses
// only show in an installed build, which no test runs: a .ps1 left inside
// app.asar (powershell.exe cannot read inside it, so every OCR scan fails) and
// OpenCV left out of resources (rune detection returns a diagnostic instead of
// rows). Both are one deleted config line away, so the lines are pinned here.
//
// Plain text, not a YAML parse: no YAML library is a declared dependency of
// main/ (js-yaml is only there transitively), and these are flat top-level lists.

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const mainDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (name: string) => fs.readFileSync(path.join(mainDir, name), "utf8");

/** The lines of a top-level key's block (indented or blank lines after `key:`), comments dropped. */
function topLevelBlock(yml: string, key: string): string[] {
  const lines = yml.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (start < 0) return [];
  const block: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== "" && !/^\s/.test(line) && !line.startsWith("#")) break;
    if (line.trim() !== "" && !line.trim().startsWith("#")) block.push(line.trim());
  }
  return block;
}

describe("electron-builder.yml", () => {
  const yml = read("electron-builder.yml");

  it("asarUnpack contains the OCR script glob", () => {
    const block = topLevelBlock(yml, "asarUnpack");
    expect(block).toContain('- "**/windows-ocr-recognize.ps1"');
  });

  it("packs the OCR script and the vision worker into the app", () => {
    // `files` filters what goes in; a script not listed is not packaged at all.
    expect(yml).toMatch(/filter:\s*\[[^\]]*"windows-ocr-recognize\.ps1"[^\]]*\]/);
    expect(yml).toMatch(/filter:\s*\[[^\]]*"vision\.js"[^\]]*\]/);
  });

  it("the script the glob names exists in the source tree and is copied by the build", () => {
    expect(fs.existsSync(path.join(mainDir, "src/vision/windows-ocr-recognize.ps1"))).toBe(true);
    expect(read("build/script.mjs")).toContain("windows-ocr-recognize.ps1");
  });
});

describe("electron-builder.fork.yml", () => {
  const fork = read("electron-builder.fork.yml");

  it("extends the upstream config rather than replacing it", () => {
    expect(fork).toMatch(/^extends:\s*\.\/electron-builder\.yml\s*$/m);
  });

  it("extraResources carries vendor/opencv to resources/opencv", () => {
    // Upstream's electron-builder.yml has no extraResources; the fork's is the only
    // place OpenCV gets packaged. Path rules: src/vision/opencv-path.ts.
    const block = topLevelBlock(fork, "extraResources");
    expect(block).toContain("- from: vendor/opencv");
    expect(block).toContain("to: opencv");
  });

  it("every start of the portable app unpacks into its own folder", () => {
    // Otherwise a second start deletes the running copy's OCR script (FINDINGS R63).
    expect(topLevelBlock(fork, "portable")).toContain("unpackDirName: true");
  });

  it("the opencv filter includes the library itself, and every named file exists", () => {
    const m = fork.match(/extraResources:[\s\S]*?filter:\s*\[([^\]]*)\]/);
    expect(m).not.toBeNull();
    const files = [...m![1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    expect(files).toContain("opencv.js");
    for (const f of files) {
      expect(fs.existsSync(path.join(mainDir, "vendor/opencv", f)), f).toBe(true);
    }
  });
});
