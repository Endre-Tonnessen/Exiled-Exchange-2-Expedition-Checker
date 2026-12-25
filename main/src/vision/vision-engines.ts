// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Lazy, memoised OpenCV for the vision worker. Nothing loads at init: the first
// rune detection pays the ~130 ms. Deps are injectable so this is testable
// without WASM; link-worker.ts wires the real initCv.

export function createEngines(deps: { initCv: (cvDir: string) => Promise<void> }) {
  let cvDir = "";
  let cvPromise: Promise<void> | undefined;

  return {
    /** Records the folder only; loads nothing. */
    configure(newCvDir: string) {
      cvDir = newCvDir;
    },
    /**
     * A failure stays memoised on purpose: retrying a broken load on every
     * detection would burn the worker for the same result. That includes a
     * timeout: 30 s is generous for a ~130 ms load, so a timeout means broken,
     * not slow, and it needs a restart.
     */
    async ensureCv(): Promise<void> {
      cvPromise ??= deps.initCv(cvDir);
      await cvPromise;
    },
  };
}
