# Vendored OpenCV.js

OpenCV's official `opencv.js` (WASM inlined), committed so the pixel code and its
tests don't depend on anything the user or the app has to fetch. Used by Expedition
rune detection (`main/src/vision/expedition-runes/`, on the vision worker) and by
upstream's Heist gem finder; more features will use it.

## History

- Upstream (Awakened PoE Trade) never shipped OpenCV. Users unzip `cv-ocr.zip`
  (APT release v3.20.10007, 2023: opencv.js plus Tesseract files) into
  `%APPDATA%\exiled-exchange-2\apt-data\cv-ocr` by hand (`docs/ocr-guide.md`).
- This fork's docs claimed the app downloads it on first run. It does not: no
  download code exists (checked 2026-12-10).
- Since 2026-12-10 the app ships this file itself and Heist gem OCR (the only user
  of `cv-ocr.zip`, with Tesseract) is removed.

## How it ships

Packaged builds carry it as an `extraResource` (`main/electron-builder.fork.yml`):
`resources/opencv/{opencv.js,LICENSE,README.md}`, a real file beside the asar. Path
per mode (`main/src/vision/opencv-path.ts`): packaged `<resources>/opencv`; unpackaged
(`npm run dev`, or `electron .` on a `--prod` bundle) `main/vendor/opencv`. The app
ignores `EE2_CV_BIN_DIR`; only the tests read it. Loading is lazy, on the worker's
first rune detection.
- Owner decision 2026-12-10: commit OpenCV's official build, because we will use it
  heavily. Official and verifiable beats the APT zip; no npm package, since the only
  repack (`@techstark/opencv-js`) has a single unverified maintainer. PoE1/Heist
  compatibility is irrelevant to us.

## Provenance

| | |
|---|---|
| Version | OpenCV 4.12.0 |
| Fetched | 2026-12-10 |
| Source | https://github.com/opencv/opencv/releases/download/4.12.0/opencv-4.12.0-docs.zip, entry `4.12.0/opencv.js` |
| docs zip SHA-256 | `48438cc274737a58ef7c2505d297c5e437245cfde4f6ecb9500079dd61a23563` (GitHub's published digest) |
| `opencv.js` SHA-256 | `c7d6967284acc7eb50897eeb4186690444396bbe834aeb7caf7a565285976829` (10,872,775 bytes) |
| Licence | Apache-2.0, `LICENSE` here (verbatim from tag 4.12.0) |

`.gitattributes` marks the file `binary` so git never rewrites line endings.

## Gotcha: export shape

This build's `module.exports` is the emscripten `Module` with a self-returning
`then`, not a Promise. `await`/`Promise.resolve` on it never settles (measured: 6+
CPU-minutes of hang vs ~130 ms to ready). Wait for `onRuntimeInitialized` and delete
the module's own `then` before resolving. Handled in
`main/src/vision/opencv-loader.ts` (`loadOpenCv`), which the app and the tests
(`specs/support/cv.ts`) both use.

## Updating

1. Read the new docs-zip digest (command in `fetch-opencv.ps1`), then
   `.\fetch-opencv.ps1 -Version <ver> -Sha256 <hex>`.
2. Rerun the rune suite and compare with the baseline before committing; numbers
   can move between OpenCV versions.
3. Update the table above.

## Considerations

- Each version adds ~11 MB to git history forever. Update rarely.
- The Apache-2.0 notice must ship with the file, including in any packaged build
  (the `extraResources` filter includes `LICENSE`).
- OpenCV 5.x may change APIs; check before jumping majors.
