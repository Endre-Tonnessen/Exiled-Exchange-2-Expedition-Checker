// OpenCV bootstrap for the pixel tests.
//
// `opencv.js` IS in this repository: OpenCV's official build under
// main/vendor/opencv (see its README), which is also what the app loads
// (opencv-path.ts). Candidates are tried in order: EE2_CV_BIN_DIR (tests only;
// the app ignores it), then the vendored copy. The tests skip cleanly only if
// both are missing.
//
// It is loaded through the production loader (opencv-loader.ts), so the rune
// suite exercises the same readiness handling as the app. That loader uses
// CommonJS `require`, not `import()`: opencv.js's UMD tail does a bare
// `Module = {}` (a ReferenceError in an ES module) and the emscripten body calls
// `require("fs")` and reads `__filename`. (An earlier comment here said esbuild
// rewrites `import()` to `require()`; it does not - the old `import()` worked
// only because Node loads an untyped .js file as CommonJS.)

import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { loadOpenCv } from "../../src/vision/opencv-loader";
import { fileURLToPath } from "url";

const requireCjs = createRequire(import.meta.url);

/**
 * A directory holding `opencv.js`, or null. `EE2_CV_BIN_DIR` wins (for a machine
 * that keeps it somewhere else), then the vendored official build.
 */
export function findCvBinDir(): string | null {
  const candidates: string[] = [];
  if (process.env.EE2_CV_BIN_DIR) candidates.push(process.env.EE2_CV_BIN_DIR);
  candidates.push(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../vendor/opencv"));
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "opencv.js"))) return dir;
  }
  return null;
}

let loading: Promise<any> | null = null;

/** A real OpenCV build - not a stub. Cached: instantiating it twice is slow and pointless. */
export function loadRealCv(binDir: string): Promise<any> {
  loading ??= loadOpenCv(binDir, (p) => requireCjs(p));
  return loading;
}
