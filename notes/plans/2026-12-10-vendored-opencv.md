# Plan: the app loads the vendored OpenCV; Tesseract only on demand

Owner decision (2026-12-10): the app always uses `main/vendor/opencv` (official opencv.js 4.12.0, Apache-2.0)
instead of APT's hand-unpacked `cv-ocr.zip` in `apt-data`. Tesseract (Heist gem OCR, PoE1-only) must not be
required at startup. The Expedition price check (Windows OCR subprocess) is untouched.

**Blocker the plan fixes:** `wasm-bindings.ts:26-27` does `cv = await cvPromise`. The official 4.12.0 export
is a thenable whose `then` returns itself, so the await never settles (measured, `main/vendor/opencv/README.md`).
Production needs the readiness handling the tests use in `loadRealCv` (`main/specs/support/cv.ts`).

## Decisions

- **D1. Ship via `extraResources` in `main/electron-builder.fork.yml`**, not in the asar, not `asarUnpack`:
  a real file at `resources/opencv/` with its LICENSE beside it (Apache-2.0 notice); no reliance on asar
  support in worker threads (OpenCV's Node path reads `fs`/`__filename`); no `app.asar.unpacked` rewriting;
  the fork yml is fork-owned, so upstream's `electron-builder.yml` stays untouched (LOCAL_DIVERGENCE row 9).
  Cost: upstream's own `npm run package` ships no OpenCV; rune detection then fails gracefully.
- **D2. Main thread resolves the folder and passes it to the worker** (the worker can't import electron).
  Unpackaged (`npm run dev`, or `electron .` on a `--prod` bundle): `path.resolve(__dirname, "../vendor/opencv")`
  with `__dirname` = `main/dist`. Packaged: `path.join(process.resourcesPath, "opencv")`.
  The app ignores `EE2_CV_BIN_DIR`; only tests read it.
- **D3. Load OpenCV lazily on first use.** Toggle off and no Heist hotkey: never loaded. First detection pays
  ~130 ms on the worker. A load failure is remembered; rune detection then returns
  `{ rows: [], diagnostic: "OpenCV could not be loaded: …" }` instead of throwing.
- **D4. Tesseract is never loaded at startup.** It, `heist-lock.bmp` and `*.traineddata` still come from
  `apt-data/cv-ocr`, on the first Heist gem OCR (`HeistGemFinder.ts`). `changeLanguage` only records the
  language; it is applied before a Heist OCR. Missing files: the call rejects, `Shortcuts.ts` swallows it,
  same as today.

## Amendment: Heist removed (owner suggestion, orchestrator ruling 2026-12-10)

Replaces D4 and the Heist/Tesseract parts of Tasks 3-5, 8-11. Heist gem OCR is PoE1-only dead code, so it is
deleted on the main side instead of made lazy: `HeistGemFinder.ts`, all Tesseract loading, `findHeistGems`,
`changeLanguage`, the `heist-gems` branch in `Shortcuts.ts` and `OcrWorker.updateOptions`. No `apt-data/cv-ocr`
dependency remains, so there is no manual `cv-ocr.zip` step. `wasm-bindings.ts` keeps only the live `cv` binding
(`initCv(dir)` via `loadOpenCv`). `vision-engines.ts` shrinks to the memoised, failure-remembering `ensureCv`.
`renderer/src` is untouched: the item-search setting stays as a no-op. `LOCAL_DIVERGENCE` row: "OpenCV ships with
the app; Heist gem OCR removed" (expiry: never by itself; hazard: upstream edits to `HeistGemFinder.ts` arrive as
modify/delete conflicts, keep deleted).

## Tasks

1. New `main/src/vision/opencv-path.ts` (pure, no electron): `resolveOpenCvDir({ isPackaged, resourcesPath, mainDir })` per D2.
2. New `main/src/vision/opencv-loader.ts`: `loadOpenCv(dir, requireFn = (p) => require(p))`. Port `loadRealCv`'s
   handling of both export shapes: resolve at once for a real Promise (APT build) or when `cv.Mat` exists;
   otherwise wait for `onRuntimeInitialized`, then `delete cv.then` and resolve. `cv.onAbort = reject`.
   CommonJS `require` (esbuild leaves a non-literal `require(p)` to runtime). Caller memoises.
3. `main/src/vision/wasm-bindings.ts` (upstream): split `init` into `initCv(dir)` and `initTesseract(binDir)`
   (Tesseract lines unchanged); drop the `import("file://…opencv.js")`. `cv` and `tessApi` stay live
   `export let` bindings (`utils.ts`, `rune-vision.ts`, `RuneDetector.ts`, `HeistGemFinder.ts` import them).
4. New `main/src/vision/vision-engines.ts`: `createEngines(deps)` with injectable `initCv`, `initTesseract`,
   `createHeist`, `applyLanguage`: `configure(binDir, cvDir)` stores folders only; `ensureCv()` memoised,
   remembers failure; `ensureHeist()` = ensureCv → initTesseract → `HeistGemFinder.create`, memoised;
   `setLanguage(lang)` records; `heistGems()` ensures Heist, applies a changed pending language, returns the
   finder. A language failure must not jam later calls (today `await _changeLangPromise` rethrows forever).
5. `main/src/vision/link-worker.ts` (upstream): `WorkerBody` delegates — `init(binDir, cvDir)` → configure;
   `changeLanguage` → setLanguage; `findHeistGems` → `(await heistGems()).ocrScreenshot(s)`;
   `detectExpeditionRunes` → `await ensureCv()`, diagnostic result on failure. Keep comments and Comlink expose.
6. `main/src/vision/link-main.ts` (upstream): `private cvDir = resolveOpenCvDir({ isPackaged: app.isPackaged,
   resourcesPath: process.resourcesPath, mainDir: __dirname })`; `api.init(this.binDir, this.cvDir)`.
   Don't touch `ocrExpeditionPanel` or `WindowsOcr.ts`.
7. `main/electron-builder.fork.yml`: `extraResources: [{ from: "vendor/opencv", to: "opencv", filter: ["opencv.js", "LICENSE", "README.md"] }]`;
   fix the stale header line "OpenCV loads from %APPDATA%".
8. `main/specs/support/cv.ts`: `loadRealCv` uses `loadOpenCv` so the rune suite exercises the production
   loader; correct the comment at lines 11-19 (esbuild does *not* rewrite `import()`; it worked because Node
   loads the untyped `.js` as CommonJS).
9. Tests: `specs/vision/opencv-path.test.ts` (dev → `main/vendor/opencv` and `opencv.js` + `LICENSE` exist;
   packaged → `<resources>/opencv`; no apt-data); `specs/vision/opencv-loader.test.ts` with fake modules
   (self-returning `then` resolves and leaves no `then`; ready module and real Promise resolve; throwing
   require and `onAbort` reject; timeout guard); `specs/vision/vision-engines.test.ts` with spies (nothing
   loads after configure + setLanguage; rune call → initCv once, initTesseract never; initTesseract rejects
   → Heist rejects, runes still work, no stale rethrow later; initCv rejects → diagnostic, tried once, no throw).
10. `LOCAL_DIVERGENCE.md`: new row "OpenCV ships with the app; Tesseract is lazy" (upstream files
    wasm-bindings/link-worker/link-main; new fork files; expiry: upstream ships OpenCV itself; hazard: keep
    upstream's Heist logic inside the engines on conflict; after a merge run a `--dir` build and check
    `resources/opencv/opencv.js`).
11. Docs: CLAUDE.md test-baseline paragraph; `DEVELOPING.md` (~94-97); `docs/ocr-guide.md` fork note at top
    (zip only for Heist gem OCR; fork builds use `%APPDATA%\tonna-exiled-exchange-2\apt-data\cv-ocr`);
    `main/vendor/opencv/README.md` (how it ships, path per mode, LICENSE, export-shape gotcha →
    `opencv-loader.ts`); `notes/expedition/EXPEDITION_OCR_PERFORMANCE.md:177` stale "skips without OpenCV".

## Verification

1. `main`: tsc, vitest (no rune-suite accuracy drop), lint.
2. `node build/script.mjs --prod`: no `file://` in `dist/vision.js`; OpenCV not inlined; `apt-data` in
   `dist/main.js` only for `binDir`.
3. `npx --no -- electron-builder --win --x64 --dir --config electron-builder.fork.yml --publish never -c.extraMetadata.version=0.16.3-tonna.99`
   (no signing; mind RELEASING.md's winCodeSign symlink trap): `resources/opencv/opencv.js` SHA-256 equals
   the vendored file's, LICENSE present, `app.asar.unpacked/windows-ocr-recognize.ps1` still present, no
   `opencv.js` in the asar.
4. Start `win-unpacked` (without `ELECTRON_RUN_AS_NODE`): starts, tray works, no OpenCV/Tesseract errors.
5. **In game only:** price-check timing/accuracy identical with the rune toggle off and on; rune rows found
   in the installed build; worker memory doesn't grow by OpenCV's size with the toggle off; Heist hotkey
   without cv-ocr does nothing, no crash.

## Risks

First detection after enabling runes ~150 ms extra (worker only). The worker can't log through main's logger.
The portable exe unpacks ~11 MB more per start. Heist would run on OpenCV 4.12 instead of APT's build
(untested, irrelevant for PoE2).
