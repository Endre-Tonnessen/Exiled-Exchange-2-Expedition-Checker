# Debug / visualisation view inside the app

Moved out of `ROADMAP.md` §1 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

**Goal:** replace the reason to open `own/ocr-playground/` — load a capture, see the
detected rows and cells drawn on it, see why a cell was classified the way it
was, without leaving the app.

**Why it's cheaper than it looks:** the detector already computes the diagnostic
data and then throws it away. `ClassifiedCell` in `panel-detector.ts` carries
`profile` — the per-hue-band peak coverage and the column it was found in — and
`RuneDetector.ts` drops it when mapping to `RuneCellResult`. `CellRect.plate`
(the measured parchment plate inside a cell's frame) is discarded the same way.
The expensive part is done; the work is not discarding it and drawing it.

**What it actually needs:**
- One worker method alongside `detectExpeditionRunes`, returning profiles,
  plates and diagnostics (`link-worker.ts`, `link-main.ts`, `ipc/types.ts`).
- A Vue view that draws the returned *fractional* rects over a canvas. The
  capture-region calibration UI is precedent for image-region work in the
  renderer.
- An image source. A **file picker** is the one that makes this a playground
  replacement — and it's the same path the fixture workflow uses. The live
  hotkey screenshot is the easier second mode.

**Where to put it:** the settings window, not the click-through overlay. Gate it
behind the existing alphas/dev flag so it isn't shipped UI.

**The version worth building first:** load a fixture BMP *plus its ground truth*
and draw expected-vs-detected together. That turns "tier 85/87" into "here is the
cell it got wrong and here is its hue profile", which is the one thing the
playground is still genuinely needed for. Worth knowing before building it: the
2026-09-17 session got exactly this signal out of a throwaway vitest file that
dumped per-cell profiles and a raw HSV column scan to the console, plus
PowerShell `System.Drawing` to crop and nearest-neighbour-upscale a cell to
6–14x. Neither is a substitute for the real view, but the cheap version found a
mechanic-level error in a few minutes, so don't treat the Vue work as a
prerequisite for looking at pixels.

**Known limit:** threshold sliders can't write back to `DEFAULT_TIER_THRESHOLDS`
(a `const` in main). Tuning stays "adjust in the UI → hand-edit the constant →
re-run the suite", unless thresholds are made overridable through the debug call
for experimentation only.
