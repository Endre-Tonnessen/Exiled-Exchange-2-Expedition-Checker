// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import path from "path";

export interface OpenCvDirInput {
  isPackaged: boolean;
  /** Electron's process.resourcesPath; only read when packaged. */
  resourcesPath: string;
  /** __dirname of the main bundle: main/dist, or app.asar when packaged. */
  mainDir: string;
}

/**
 * Where the app's own copy of OpenCV (official opencv.js, main/vendor/opencv)
 * lives. Pure and electron-free: the worker thread cannot import electron, so
 * the main thread resolves this and passes it down.
 *
 * Packaged, it is an extraResource: a real file beside the asar, not inside it,
 * because OpenCV's Node path reads `fs` and `__filename` and the worker should
 * not depend on asar support. Unpackaged, `mainDir` is main/dist, so the vendored
 * folder is its sibling. Nothing here reads apt-data or EE2_CV_BIN_DIR: that
 * variable is a test-only override (specs/support/cv.ts).
 */
export function resolveOpenCvDir(input: OpenCvDirInput): string {
  if (input.isPackaged) return path.join(input.resourcesPath, "opencv");
  return path.resolve(input.mainDir, "../vendor/opencv");
}
