// OpenCV bootstrap for the pixel tests.
//
// Two things here are not obvious and cost an afternoon each if rediscovered:
//
// 1. `opencv.js` IS in this repository now: OpenCV's official build under
//    main/vendor/opencv (see its README). The app itself does not download it;
//    users unpack APT's cv-ocr.zip into the data directory by hand (link-main.ts's
//    `binDir`). Candidates are tried in order: EE2_CV_BIN_DIR, the vendored copy,
//    then that data directory. The tests skip cleanly only if all are missing.
//
// 2. It must be loaded as CommonJS, via createRequire - NOT with `import()`.
//    wasm-bindings.ts uses `await import("file://" + ...)`, which works in the
//    shipped app only because esbuild bundles that worker to CJS and rewrites
//    the call to `require()`. Under a real ESM loader the same file throws:
//    its UMD tail does a bare `Module = {}` (a ReferenceError in strict mode),
//    and the emscripten body underneath calls `require("fs")` and reads
//    `__filename`, neither of which exists in an ES module. createRequire gives
//    it the CJS environment it actually needs, which is also the environment it
//    gets in production.

import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";

const requireCjs = createRequire(import.meta.url);

/**
 * A directory holding `opencv.js`, or null. `EE2_CV_BIN_DIR` wins (for a machine
 * that keeps it somewhere else), then the vendored official build, then the
 * user's apt-data/cv-ocr (APT's build, unpacked by hand).
 */
export function findCvBinDir(): string | null {
  const candidates: string[] = [];
  if (process.env.EE2_CV_BIN_DIR) candidates.push(process.env.EE2_CV_BIN_DIR);
  candidates.push(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../vendor/opencv"));
  if (process.env.APPDATA) {
    candidates.push(path.join(process.env.APPDATA, "exiled-exchange-2", "apt-data", "cv-ocr"));
  }
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "opencv.js"))) return dir;
  }
  return null;
}

let loading: Promise<any> | null = null;

/**
 * A real OpenCV build - not a stub. Cached: instantiating it twice in one
 * process is slow and pointless.
 *
 * The export shape differs by build. APT's exports a Promise of the cv namespace.
 * The official build exports the emscripten Module itself, which carries a
 * self-returning `then`: `Promise.resolve(module)` keeps unwrapping it forever and
 * never settles (measured: 6+ CPU-minutes of hang, vs ~130 ms to ready). So for a
 * non-Promise we wait for `onRuntimeInitialized` and delete the module's own
 * `then` before resolving.
 */
export function loadRealCv(binDir: string): Promise<any> {
  loading ??= new Promise((resolve, reject) => {
    try {
      const cv = requireCjs(path.join(binDir, "opencv.js"));
      if (typeof cv?.then === "function" && cv instanceof Promise) {
        resolve(cv);
        return;
      }
      const ready = () => {
        delete cv.then;
        resolve(cv);
      };
      if (cv.Mat) ready();
      else cv.onRuntimeInitialized = ready;
    } catch (e) {
      reject(e);
    }
  });
  return loading;
}
