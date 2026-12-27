# RuneHelper (and its fork expeditionWiz)
https://github.com/Denzeriko/RuneHelper · analysed at 9752f77 (2026-12-08). Fork: https://github.com/imbermuda/expeditionWiz at its `master` (4 commits on a July 2026 RuneHelper, 131 behind), read through a second remote in the same clone.
License: MIT (code). The recipe data is scraped from poe2db; localised names come from the official trade data → ideas only, unless the owner agrees otherwise
Stack: C++20, CMake, vcpkg, Dear ImGui; its own small CNN line reader (one 0.5 MB model per language); Windows and Linux (X11, Wayland)

Scope: the Runeshape features and the fork's additions. Paths are relative to the clone
root. Fork-only code is cited as `wiz/master:<path>`. No agent-instruction files.
Nothing was built or run.

## In one paragraph

A native price overlay for the Runeshape reward panel, at version 2.0.3. Neither Tesseract
nor Windows OCR is used. The author trained a small text model per client language,
covering nine languages. The user drags a region once. A worker polls about every
100 ms and OCRs only when pixels change. Prices go to a click-through window beside the
panel. It has the best test discipline of any tool analysed so far: golden outputs,
truth files, perturbed robustness scenes, and cross-validation for the model. It does
**no gilding detection**, so it doesn't help with our weak point. Its value for us is
three things: the recipe database with a scraper (our ROADMAP §6 gap), using the recipe's
rune count to check the cell count, and a per-wave value figure. The fork's "pick
advisor" scores runes by an untested formula, and RuneHelper's master dropped it.

## Features

### Finding the panel and rows
- How they do it: there's no game anchor. Inside the user's region, the right frame edge is
  found and held while it moves 2 px or less (`RuneHelper/ocr/PanelPreparation.cpp`,
  `architecture.md` step 1). Wide panels are scaled down, and brightness is renormalised
  for HDR and dimmed captures. Rows are bands of dark ink, with full-height lines and the
  frame erased first so they can't chain rows together (`RuneHelper/ocr/RowFinder.cpp:11-24`).
  The fork's "book border" fix (`wiz/master:RuneHelper/ocr/OCR.cpp:184-197`) is an older
  form of the same idea. Tests cover 1280 to 3840 px wide captures.
- How we do it today / what we lack: Windows OCR returns lines, so we have no row finder to
  break. Our failure mode is calibration ("row height 8–40% of region width").
- Proposed verdict: skip. Read it against C13 only if we ever drop manual calibration.
- Owner's verdict:

### Reading rows and pricing
- How they do it: about 18% edit tolerance, pruned by length and letter histogram
  (`RuneHelper/ocr/NameMatcher.cpp`). Counts are accepted as "3x", "(3)", "x3" or a bare 3,
  and reads below confidence 80 are dropped (`ocr/OCR.cpp:21`). Prices come from 13
  poe.ninja exchange categories through the author's proxy, falling back to poe.ninja
  after three failures. A failed category is isolated, not fatal
  (`RuneHelper/price/PoeNinjaPriceProvider.cpp:28-160`).
- How we do it today / what we lack: the same chain in `price-match.ts` (since replaced by `price-key.ts`) / `parsing.ts`.
  We have no per-category failure isolation.
- Proposed verdict: already-have for matching. Cross-ref C10 for failure isolation and
  keep-last-good. Skip the CNN and the nine languages.
- Owner's verdict:

### Rune cells by recipe count
- How they do it: identity comes from the recipe table (reward and count give the ordered
  runes). `RuneHelper/ocr/RuneTileLocator.cpp` then splits the icon strip into exactly
  the recipe's number of squares. It rejects the split if the pitch isn't roughly square
  (0.6–1.5× height) or if the seams are as busy as the centres (`:302-354`). A "rare" set of
  runes, from a poe2db sprite prefix, gets a yellow box.
- How we do it today / what we lack: we find cells structurally (17/19 exact counts on our
  fixtures), with no outside check on the count.
- Proposed verdict: take as an experiment. Use the recipe's rune count to validate or
  repair the detected cell count (C4, ROADMAP §2). It needs no new data. Skip their
  "rare" list as a tier source. It calls Sky and Ward rare where we measured plain blue
  ink, and it omits Opulent, so it's probably a drop-rarity class.
- Owner's verdict:

### Recipe database and its refresh
- How they do it: `RuneHelper/resources/combinations.json` holds 322 recipes, each with
  output, count, level, category, ordered runes and names in each language. It's built
  by `tools/scrape_poe2db.py`, which originated in the fork and is credited with
  permission. The scraper takes the rune link target as authoritative over the icon
  filename, and fills localised names from the official trade data. The app embeds the
  file as a baseline, and accepts a downloaded copy only if it validates and isn't
  older (`RuneHelper/recipes/RecipeDatabase.cpp:208-250`). Its notes say "Gasp" and
  "Enrage" are icon art names, and the display names are Volcanic and Rage.
- How we do it today / what we lack: `rune-combinations.json` holds 314 recipes (poe2db has
  322), fetched 2026-09-14 and copied from RuneshapePriceChecker, with no scraper of ours. ROADMAP §6 calls that the highest-risk gap.
- Proposed verdict: take. Write our own scraper from their documented page structure.
  Diff their 322 against our 314 first, since theirs is newer. Record the Volcanic/Gasp
  answer under ROADMAP §6, unverified in game. Don't use their update proxy. Mind the
  poe2db licence question in [mrw-overlay-poe2.md](mrw-overlay-poe2.md).
- Owner's verdict:

### Value per wave
- How they do it: row price divided by its rune count, shown as "Nw X/w". The best row is
  cyan, and near-ties prefer the shorter recipe (`RuneHelper/features/ExpeditionFeature.cpp:91-147`).
  This rests on one rune being one wave. poe2db's text reads as runes minus one
  (`notes/expedition/AUDIT.md` M-36), so divide by that if we build it.
- How we do it today / what we lack: we show price and rune ratings, with no per-wave figure.
- Proposed verdict: take. It's cheap and renderer-only. Cross-ref C6. Whether it's the
  right metric is the owner's call: it ignores wave difficulty and the value of gilded
  runes.
- Owner's verdict:

### Placed-rune inference
- How they do it: the longest rune prefix shared by every visible recipe is treated as
  already placed, and each row lists only its remaining runes
  (`ExpeditionFeature.cpp:420-460`). This assumes the panel shows only reachable recipes,
  in fixed order.
- How we do it today / what we lack: nothing.
- Proposed verdict: take as an experiment, testing the assumption on our 11 fixtures
  first. It differs from C5: placed runes aren't the gilded carried set.
- Owner's verdict:

### The fork's pick advisor and rune inventory
- How they do it: each recipe is treated as an unordered set of runes. Every incomplete,
  priced recipe adds value ÷ (missing runes)² to each rune it lacks, and the runes are
  ranked (`wiz/master:RuneHelper/recipes/ExpeditionAdvisor.cpp:98-218`, exponent at
  `:15`). The overlay shows "PICK #1 12.4ev". The inventory is a JSON file updated by a
  Take button or by hand (`wiz/master:RuneHelper/ui/UIDraw.cpp:312-377`).
- How we do it today / what we lack: nothing. C5 and C6 are the related plans.
- Proposed verdict: skip. The weighting is arbitrary and unmeasured, "ev" isn't an
  expected value, it ignores recipe order and unpriced rewards, and RuneHelper's master
  dropped it. A "closest completable recipes" list is a fair UI idea once C5 exists.
- Owner's verdict:

### Scheduling, overlay and tests
- How they do it: F8 toggles continuous reading, F9 reads once, F10 picks the region. A
  frame is read only when it differs from the last read by more than 0.2% of pixels by
  more than 8 levels, at least 600 ms have passed, and it's settled or 1.5 s old. Capture
  pauses when the game isn't in front, checked by window class, never title. Labels
  clear after three empty frames, and unchanged row crops reuse their text
  (`architecture.md`, "When a frame is read").

  Tests compare each real panel against a golden output (`--bless` to update) and score
  it against hand-written truth for phantom rows, missed rows and exact text
  (`tests/ocr/ocr_golden.cpp`). Every panel is also tested dimmed, scaled to 4K, loosely
  cropped over a busy scene and with a narrow margin. The tile locator is tested on
  shifted and scaled scenes (`tests/ocr/ocr_rune_tiles.cpp`). The model is judged by
  4-fold cross-validation.
- How we do it today / what we lack: a hotkey plus a short rescan. Our fixture suite
  measures but doesn't gate: 11 captures, no 4K and no hovered row.
- Proposed verdict: cross-ref ROADMAP §4 option A. Their thresholds show that skipping
  unchanged frames works. Take the perturbed-variant idea into ROADMAP §2: derive dim,
  scaled, shifted and busy variants from existing fixtures. A hovered row would still
  need a real capture.
- Owner's verdict:

## Ideas worth stealing (not features)

- Accept a downloaded data update only if it validates and isn't older than the shipped
  one (`RecipeDatabase.cpp:208-250`). For ROADMAP §6.
- A "partial data" flag in the dataset, shown in the UI. Also a one-line diagnostics view
  (combinations loaded, rows unresolved).
- Check the foreground window by class, not title.

## Not relevant to us

The CNN and its training, nine languages, Linux and Wayland, waystone and tablet
filters, clipboard price lookup, the self-updater, the ImGui settings UI.

## Safety notes

- Endpoints: a price and recipe proxy on the author's domain, falling back to poe.ninja;
  and the GitHub releases API.
  - A downloaded recipe file is checked only for structure and date, with no signature.
    A compromised proxy could poison names, but couldn't run code.
  - The self-updater checks the GitHub-reported digest for the same asset, which doesn't
    protect against a compromised release.
- A clipboard watcher reads changes; the docs say nothing is logged or sent. Their docs
  say Defender flags their build.
- The test panels are real game screenshots and weren't checked for personal content.
  Don't copy them.
- To read the fork, a second remote (`wiz`) was added to the clone's git config. That's
  the only change made in the clone.
