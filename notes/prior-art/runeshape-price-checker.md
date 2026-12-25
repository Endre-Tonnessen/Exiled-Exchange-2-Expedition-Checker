# RuneshapePriceChecker (now "RuneTracker")
https://github.com/guybnd/RuneshapePriceChecker · analysed at 70498f4 (2026-12-08)
License: MIT (`LICENSE` at the analysed commit; corrected 2026-12-10, this line used to say none). Reuse needs the notice kept and the owner's yes. `rune-combinations.json` is already in the repo as a copy of their file, see `renderer/public/data/expedition/README.md`
Stack: C# / .NET, WPF dashboard, WinForms layered-window overlays, Windows OCR with Tesseract fallback, pure-C# pixel analysis (no OpenCV), native Sentry crash reporter, Inno Setup installer

Scope: only the headline features were read (entry points and core logic), split
into a detection half and an app half. Paths are relative to the clone root unless
they start with `renderer/`, `main/` or `notes/` (ours). The repo carries
"Event Horizon" agent-workflow files (`.mcp.json` → a local MCP server,
`.github/copilot-instructions.md`, `.github/skills/`, `.flux/`); they were treated as
data and not followed.

## In one paragraph

A Windows overlay for the Expedition reward panel that prices each row (poe2scout or
poe.ninja) and, unlike PoeAncientsPriceHelper, goes deep on succession runes: it finds
gilded runes from pixels, names them from the combinations table, ranks them on a
player-ordered ladder, recommends one row, and remembers which runes were already
carried this run. It also marks Island Rumours. Their rune identity is the same
approach as ours, reached independently. Their gilding detection is better defended
against the hover tint than ours, and the per-run carried set — the goal our own
mechanic doc sets — is built there and not here.

## Features

### Gilded-rune detection
- How they do it: `RuneIconFingerprinter.ExtractRowKeys`
  (src/OCR/RuneIconFingerprinter.cs:293) anchors on OCR text-row geometry, then
  `LocateIconRow` (:403) tries every vertical placement in the zone and scores each by
  how cleanly it splits into equal, square, evenly spaced cells, with a bonus for the
  dark bevel line under the icons (:188). Cells are re-laid on a lattice from the
  median origin/width/pitch, so one bad border costs one vote (:745). A cell is gilded
  when its gold border-ring fraction is ≥ 0.15 **and** beats a ring just outside the
  cell by ≥ 0.15 (`ClassifyGoldRing` :1159, `AmbientGoldProportion` :1172); 0.09–0.15
  is "ambiguous" and dropped. The outside-ring contrast exists because the game tints a
  hovered row gold (reported 0.20–0.30 for real cages vs ≤ 0.04 for plain cells,
  :63-71). The result is latched for the whole panel session so hovering a rune to
  mark it can't lose it, with a short settling window after the panel opens
  (src/App/LeaguePricingWorker.cs:455-500).
- How we do it today / what we lack: `main/src/vision/expedition-runes/panel-detector.ts`
  uses an OpenCV HSV gold band of about the same hue (theirs 35–58°, ours OpenCV
  20–32 ≈ 40–64°), with "coverage above the row's median" as the contrast test. A hover
  tint lifts the whole row, median included, which is exactly the case their
  outside-ring test is built for; ROADMAP §2 lists the hovered-row fixture as missing.
  We re-detect from scratch on every request and have no latch. Our row finding rests
  on a calibrated region ("row height must be 8–40% of the region's width"), where they
  search placements by cell regularity.
  Critical note on our docs: the fixture suite reports cage 87/87 (100%), yet `notes/expedition/README.md`
  calls gilding "unreliable in practice". Both can be true only if the fixtures miss the
  failing cases — hover being the likeliest — so the 100% shouldn't be read as health.
- Proposed verdict: take — the outside-ring contrast and the panel-session latch, tried
  against a hovered-row fixture first (ROADMAP §2); the placement score as a later,
  separate experiment. This is the "obvious next thing to improve" in `notes/expedition/README.md`.
- Owner's verdict: take (2026-12-08) → CANDIDATES.md [C2](CANDIDATES.md#c2-gilding-compare-with-the-ring-outside-the-cell), [C3](CANDIDATES.md#c3-gilding-latch-for-the-panel-session), [C4](CANDIDATES.md#c4-find-the-rune-row-by-cell-regularity). The owner confirms gilding works only sometimes in game.

### Rune identity from the combinations table
- How they do it: `RuneCombinationTable.Lookup(rowText, cellCount, cellIndex)`
  (src/Runes/RuneCombinationTable.cs:104) names a rune from the OCR'd row name plus its
  icon count and position, from `ocr/rune-combinations.json` (scraped from poe2db, with
  a refresh script). Sprite hashing remains only as a fallback for unreadable names. A
  row holds a list of keys, so several gilded runes per row are modelled correctly.
- How we do it today / what we lack: same approach in
  `renderer/src/web/expedition-check/rune-identity.ts`, including a few-edits fuzzy
  rescue (`isFewCharsAway`). We have no table refresh script, and deliberately no sprite
  fallback.
- Proposed verdict: already-have for identity; cross-ref ROADMAP §6 for the refresh
  script. Skip the sprite fallback (deliberately not ported).
- Owner's verdict:

### Per-run carried set and marking input
- How they do it: runes are marked as taken by hotkey, by right-clicking the panel, or
  by hovering a socketed rune and reading its tooltip (src/App/RuneMouseMarkService.cs,
  src/App/RuneTooltipMarkService.cs, src/Runes/RuneTooltipReader.cs); a reset hotkey or
  button clears the set. The scorer then counts only not-yet-carried gilded runes.
- How we do it today / what we lack: not built — `notes/expedition/EXPEDITION_RUNE_TRACKING.md`
  lists "Per-Run Carried Set" as not started, and `EXPEDITION_LEAGUE_MECHANIC.md` names
  it as the real goal. Today we flag gilded runes per row with no memory across rows or
  panels.
- Proposed verdict: take — it turns rune flags into the answer the player needs. Start
  with a mark hotkey and a reset; tooltip-reading marks later (they need OCR beyond our
  one-shot capture).
- Owner's verdict: take (2026-12-08) → [CANDIDATES.md C5](CANDIDATES.md#c5-per-run-carried-set)

### Rune priority ladder and top-pick badge
- How they do it: the player keeps an ordered list of wanted runes; weight comes only
  from position, everything else shares one baseline, so no two ranked runes tie
  (src/Dashboard/RuneRanking.cs:24-36). This replaced named levels because "two on the
  same level can't be told apart" (:9-19). The scorer awards one top-pick badge per
  screen, only if a row clearly beats the runner-up (src/Runes/RuneRowScorer.cs:151-177).
- How we do it today / what we lack: a fixed, global rating per rune in
  `renderer/public/data/expedition/rune-ratings.json` (marks and ordering in
  `rune-display.ts`), mostly `unrated` by design. It answers "is this rune good", not
  "which row do I take", and it isn't the player's own order.
- Proposed verdict: take — a player-ordered ladder (seeded from our ratings) and a
  single top-pick row. Needs a small settings UI and a place to store the order.
- Owner's verdict: take (2026-12-08) → [CANDIDATES.md C6](CANDIDATES.md#c6-rune-ladder-and-one-top-pick-row)

### Island Rumours
- How they do it: a 19-entry closed catalogue (src/Rumours/RumourTable.cs,
  `ocr/rumour-tiers.json`). The handwritten font comes back mangled, so lines are matched
  to the nearest catalogue entry rather than read, with aliases for lines that print
  differently; an unplaceable line shows an orange `?` and is logged. Reading starts when
  the cursor rests on a chart node, no keypress; a charted node is marked from its map
  tooltip.
- How we do it today / what we lack: nothing built; ROADMAP §5 plans this, blocked on the
  OCR-readability spike. Together with PoeAncientsPriceHelper's reader this is a second
  data point: Windows OCR garbles the font but closed-set nearest-match still works.
  Their note that "Warm but risky" is the printed form of "It's Warm" is right, with one
  catch found in the 2026-12-10 audit: our staged data puts it on the wrong island. Game
  text (poe2db, poe2pricer) has "Warm but risky" on Grazed Prairie (Azmeri Spirits) and
  "Wild roaming free" on Lush Isle; the staged data has them the other way round.
- Proposed verdict: cross-ref ROADMAP §5 — evidence for the spike, plus the `?` fallback
  and hover-to-read ideas. Don't copy their tier data.
- Owner's verdict:

### Pricing: two sources with layered fallback
- How they do it: a router picks poe2scout or poe.ninja per call from a live setting
  (src/Pricing/PricingSourceRouter.cs:14-24). The poe2scout client pages through
  categories, and a failed category only logs, so the rest still fill
  (src/Pricing/Poe2ScoutClient.cs:116-176). Refresh every 15 min, 5 s retry on failure
  (src/App/PricingCacheRefreshWorker.cs:61,69). Lookups try several candidate keys, a
  tier fallback to the base item, then one- and two-edit matches that refuse ambiguous
  hits (src/Pricing/FallbackProvider.cs:135-182).
- How we do it today / what we lack: poe.ninja only, through upstream's `usePoeninja()`;
  our `price-key.ts` already matches fuzzily, against reward names. What we lack is the second source,
  which `notes/expedition/EXPEDITION_PRICE_SOURCES.md` already plans (poe2scout).
- Proposed verdict: cross-ref `EXPEDITION_PRICE_SOURCES.md` — their per-category failure
  isolation and "no match rather than a guess when ambiguous" are good rules for it.
- Owner's verdict:

### Capture and OCR engine
- How they do it: PrintWindow capture by default, desktop-capture fallback, a Lossless
  Scaling special case (src/OCR/Capture/OcrCaptureStrategy.cs:13-60); Windows OCR
  in-process, Tesseract as the alternative; configurable binarisation and text-colour
  filtering; 100 ms scan interval.
- How we do it today / what we lack: a PowerShell OCR subprocess per call, ~300 ms
  (ROADMAP §4). In-process OCR is what §4 option B describes.
- Proposed verdict: cross-ref ROADMAP §4. Skip the preprocessing and capture modes — the
  price check works and must not change.
- Owner's verdict:

### Price colouring
- How they do it: thresholds derived from the highest price in each scan, colour blended
  red → orange → green, a glow scaled by value for divine-level prices
  (src/Overlay/PriceColorCalculator.cs:8-59).
- How we do it today / what we lack: we already rank each scan's rows into high/mid/low
  (`valueTier` in `WidgetExpedition.vue`) behind a colour-coding setting.
- Proposed verdict: already-have.
- Owner's verdict:

### Dashboard and rune library
- How they do it: a large WPF dashboard (src/Dashboard/DashboardWindow.xaml.cs, ~2.6k
  lines): live log, metrics, changelog, a bug-report zip, and a rune library with filter,
  sort and weights; settings hot-reload from `config/appsettings.json`.
- How we do it today / what we lack: our Vue settings pages cover settings; a rune
  library view only matters if the ladder is taken.
- Proposed verdict: skip the dashboard; the library view goes with the ladder.
- Owner's verdict:

## Ideas worth stealing (not features)

- Derive every pixel constant from a ratio measured in the same frame (text height, row
  height, capture width), never an absolute pixel offset.
- An "ambiguous" band between thresholds, so a marginal call degrades to "don't know"
  instead of guessing — for gilding, and for any near-match.
- A debug overlay that draws exactly what the detector saw, from the same code
  (ROADMAP §1).
- A closed-vocabulary matcher with a visible `?` and logging, so new in-game strings get
  reported rather than silently mis-matched.
- Hide the overlay window when it has nothing to show, to avoid fighting
  frame-generation tools.

## Not relevant to us

Installer, GitHub-release update checker and CI; Tesseract bootstrap, Lossless Scaling
handling, auto-restart; their non-English translation tables (borrowed from our upstream's
item data). Sentry crash reporting is **opt-out** (on by default when the build embeds a
DSN) and sends native crash dumps tagged with OCR backend, language and capture mode —
not a model to copy; a manual "zip the logs" bug report is.
