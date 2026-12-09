# poe2-ritual-checker
https://github.com/Dev-Jahn/poe2-ritual-checker · analysed at 7c16291 (2026-12-08)
License: MIT (code, tools and docs only; the committed item art, UI crops and models derived from them are game art, not reusable) → ideas only unless the owner agrees otherwise
Stack: C# / .NET 8, WPF, OpenCvSharp, Windows.Graphics.Capture (HDR) with GDI fallback, Windows.Media.Ocr (Korean client), SQLite price cache, Python tools for data and evaluation

Scope: whole repo, about 10k lines of C#. Paths are relative to the clone root. No
agent-instruction files. Nothing was built or run, so its accuracy figures are the
author's, not checked here. [poe2pricer](poe2pricer.md) adapts its Ritual recogniser from
this one.

## In one paragraph

A single-purpose price overlay for the Ritual favour window: a 12×10 grid of reward
icons that shows names only on hover. On F8 (or a controller chord) it finds the grid
without calibration, names each icon by template matching against a committed art
catalogue, reads stack sizes, prices from poe.ninja and draws a tag on every icon. It
then watches the window every 300 ms until it closes. Version 0.4.0, a prerelease, built for the
Korean client. Its evaluation is unusually formal (manifested private captures,
session-level splits), but the author says the results aren't independent. For us it
answers ROADMAP §13's open question: icons only, so no cheap OCR route. It also shows
what the image route really costs.

## Features

### Finding the Ritual window
- How they do it: no calibration. An empty-cell template is matched across cell
  sizes, first at the expected size, then swept 16–116 px. Peaks at TM_CCOEFF_NORMED
  ≥ 0.76 are grouped by lattice phase, and spacing and origin are fitted by regression
  (`src/Ritual.Core/Vision.cs:763-914`). Header art then corrects the origin
  (`AnchorGrid`, `:964`), and the window is verified by title, tribute line or defer
  icon plus a lattice check (`:987`). Ultrawide frames are tiled (`:765`). Capture is WGC
  in 16-bit HDR with a tone-map LUT (`WgcCapture.cs:77-120`).
- How we do it today / what we lack: no grid detection anywhere. Expedition uses a
  user-calibrated region. OpenCV's `matchTemplate` is already used in our worker
  (`main/src/vision/HeistGemFinder.ts:97`), so the same approach is feasible.
- Proposed verdict: take the idea (empty-cell lattice plus anchor art, no calibration),
  cross-ref ROADMAP §13. It needs our own crops; theirs are Korean-UI crops and game art.
- Owner's verdict:

### Naming the icons
- How they do it: every art variant becomes a 24×48 reference holding a grey, a Sobel-edge
  and a colour-ratio vector (`Vision.cs:1077-1163`). The score is 0.70 × masked grey
  correlation + 0.30 × edge correlation, minus a colour penalty on saturated pixels
  (`:680`, `:1165`). The mask clips the corner where stack digits and the controller
  caret sit (`:34-38, 205-219`). Multi-cell items (1×1 to 2×4) are tried from every occupied
  cell and resolved into the best non-overlapping cover (`RegionPartitioner.cs`,
  `Vision.cs:507-574`). Omens get extra scale and shift variants (`:150-163`). A
  result is "~" (estimated) below 0.80 or with a lead under 0.08 (`:606`).

  Version 0.4.0 added 177 prototypes learned from real captures, trusted at ≥ 0.82 with a
  0.04 lead (`:329-361, 547-550`, `data/recognition-model.json`). They were needed
  because plain art matching failed on omens and dimmed or cursor-covered items. A
  continuity layer keeps the previous name when a near-tie flips on an unchanged screen
  (`RecognitionContinuity.cs`). Hovering an item lets the OCR'd tooltip overrule the
  guess (`TooltipBinding.cs`, `MainWindow.cs:1332-1381`). A season list drops items that
  can't appear (`data/ritual-pool.json`). Tiered currencies get no special handling.
  The catalogue (956 items) is built offline from poe2db pages and art plus GGG's
  trade static list, refreshed by re-running a tool (`tools/update_catalog.py:113-136`,
  `tools/update_official_art.py:19-37`).
- How we do it today / what we lack: no icon matching and no icon catalogue. Our
  identity work is text-based.
- Proposed verdict: cross-ref ROADMAP §13. It's feasible, but the hard part is not the grid.
  It's the learned prototypes, the ambiguity handling and per-patch catalogue upkeep.
  poe2db art is reusable for us under the owner's poe2db decision, which removes one
  blocker their licence note raises for others.
- Owner's verdict:

### Stack sizes
- How they do it: omens and uniques are fixed at 1 (`RitualQuantity.cs`). Others OCR the
  corner digits (1–4 digits), with a template fallback for a lone "1" (`Ocr.cs:104-130`).
  An unread stack shows "quantity unknown" rather than a guess (`Valuation.cs:9`).
- How we do it today / what we lack: no equivalent.
- Proposed verdict: take the "never guess a number" rule for any count-bearing feature.
- Owner's verdict:

### Pricing
- How they do it: poe.ninja's PoE2 economy API, 14 exchange and 9 unique categories,
  1 s spacing, 30-min refresh, ETag, Retry-After with persisted backoff, and a SQLite
  cache that keeps the last price, marked "*", on failure (`NinjaMarket.cs:32-60, 119-161, 243-270`).
  Shown in exalted below one divine, divine above (`Valuation.cs:7-42`). A unique with
  several variants shows the most-listed one as "≈". Also shown: value per 1000 tribute
  (`Valuation.cs:49`).
- How we do it today / what we lack: `renderer/src/web/background/Prices.ts` already
  loads poe.ninja exchange and stash overviews. The Ritual category has the same shape,
  so no new source is needed.
- Proposed verdict: already-have for the data. Take "value per 1000 tribute" as a display
  idea for §13, and keep-last-value with a stale marker for C10.
- Owner's verdict:

### Overlay and hotkey/watch loop
- How they do it: a click-through topmost window excluded from capture
  (`SetWindowDisplayAffinity`, `Overlay.cs:114-154`), so tags never enter the next frame.
  Tags hide where the hover tooltip overlaps (`:92-101`). Colour encodes value only, on a
  log scale (`Presentation.cs:24`). Confidence is shown by text markers only: "~"
  identity, "≈" price estimate, "*" stale. After the hotkey, a 300 ms loop re-checks a
  few cells, re-analyses on scene change (mean diff > 0.025), and ends after two missed
  frames (`MainWindow.cs:1170-1304`, `RitualPresence.cs`). It is idle when the game isn't
  in the foreground.
- How we do it today / what we lack: Expedition is one screenshot per hotkey press, shown in a
  Vue panel. Not checked: whether our overlay can appear in our own screenshot
  (`main/src/windowing/GameWindow.ts:54`). It matters once tags sit over the window
  being read.
- Proposed verdict: take the marker convention (fits C9). Skip the watch loop at first.
  Its "fingerprint the scene, keep the previous result" is close to C1.
- Owner's verdict:

### Evaluation, CLI, release
- How they do it: `src/Ritual.Cli` replays saved captures through the engine for
  regression runs. The evaluation records hash, session, resolution class, HDR,
  window mode and complete/partial ground truth, with session-level train/validation
  splits (`docs/EVALUATION_FORMAT.md`, `docs/RECOGNITION_DATA.md`,
  `tools/replay_regression.py`). Reported: 46 captures, 641 observations, 0 regression
  errors; median vision 485 ms. CI pins actions by SHA and runs a publication audit
  for personal paths and credential patterns (`tools/check_publication.py`). Release
  adds provenance attestation and SHA256SUMS.
- How we do it today / what we lack: our fixtures and "measure, don't assert" are
  less formal (no session split, no fixture metadata). Our release pipeline matches
  theirs in design. We have no automated publication audit; our public-repo rule is
  a manual check of the staged diff.
- Proposed verdict: take the publication-audit idea as a small CI candidate. Take
  fixture metadata and session splits if icon matching is ever built. Already-have
  for release.
- Owner's verdict:

## Ideas worth stealing (not features)

- **Exclude the overlay from capture** (`Overlay.cs:151`), noted in poe2pricer too, where
  self-capture caused flicker. Check what our overlay library does first.
- **Generation counter** that drops late async results after a newer capture
  (`GenerationGate`, `src/Ritual.Core/Models.cs:142`). C1 may need it.
- **Closed only after two missed frames** (`RitualPresence.cs`), so one bad frame doesn't drop the overlay.
- **Tooltip confirms or overrules the icon guess** and clears the "~".

## Not relevant to us

XInput and the controller caret, Korean OCR and tooltip parsing, the defer-mode UI,
the SQLite store, the manual trade search (F9), the legacy poe2scout connector, WPF
and the single-file exe. All committed PNGs (`data/images/`, `data/official-images/`,
`data/ui/`, `tests/fixtures/`) and the models derived from them are game art. Don't
copy them.

## Safety notes

- Endpoints: poe.ninja, www.pathofexile.com (trade2 search/fetch/static/stats),
  api.poe2scout.com (legacy, CLI). The Python tools also use poe2db.tw,
  cdn.poe2db.tw and web.poecdn.com. Nothing is uploaded, and no game files are read.
- `build.ps1` only builds, tests and bundles an allowlisted asset zip. Workflows pin
  actions and keep write and attestation rights to the release job. The exe is unsigned.
- Captures are saved beside the exe. The app warns that they can show character names.
- The clone holds `obj/Debug` intermediates and empty `bin/` folders, which look like a
  design-time build by the editor's C# tooling. Worth checking against the read-only policy.
