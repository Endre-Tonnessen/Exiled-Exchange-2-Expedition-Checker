// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import path from "path";

// Never settle-forever: the official build signals readiness only through
// onRuntimeInitialized, so a build that never gets there would hang the worker's
// first rune call. Measured load is ~130 ms; this is a generous ceiling.
const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * Load `<dir>/opencv.js` and wait until it is usable. The caller memoises.
 *
 * Two export shapes exist and both must work:
 * - APT's build exports a real Promise of the cv namespace.
 * - The official 4.12.0 build exports the emscripten Module itself, which carries
 *   a self-returning `then`. Awaiting or `Promise.resolve`-ing it unwraps it
 *   forever and never settles (measured: 6+ CPU-minutes of hang, against ~130 ms
 *   to ready), so for a non-Promise we wait for `onRuntimeInitialized` and delete
 *   the module's own `then` before resolving.
 *
 * Loaded with CommonJS `require`: its UMD tail does a bare `Module = {}` and the
 * emscripten body calls `require("fs")` and reads `__filename`, none of which
 * exist under an ES-module loader. esbuild leaves a non-literal `require(p)` to
 * runtime, so the worker bundle (CJS) resolves it against the real file.
 */
export async function loadOpenCv(
  dir: string,
  requireFn: (p: string) => any = (p) => require(p),
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<any> {
  return await new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = (cv: any) => {
      clearTimeout(timer);
      resolve(cv);
    };
    const fail = (e: unknown) => {
      clearTimeout(timer);
      reject(e instanceof Error ? e : new Error(String(e)));
    };
    try {
      const cv = requireFn(path.join(dir, "opencv.js"));
      const arm = () => {
        timer = setTimeout(() => {
          fail(new Error(`OpenCV timed out after ${timeoutMs} ms`));
        }, timeoutMs);
      };
      if (cv instanceof Promise) {
        arm();
        cv.then(done, fail);
        return;
      }
      const ready = () => {
        delete cv.then;
        done(cv);
      };
      cv.onAbort = fail;
      if (cv.Mat) {
        ready();
      } else {
        cv.onRuntimeInitialized = ready;
        arm();
      }
    } catch (e) {
      fail(e);
    }
  });
}
