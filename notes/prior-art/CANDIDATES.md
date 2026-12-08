# Candidates from prior art

Every feature, fix or idea we want to try, with the pros and cons gathered from
every tool that has one. Analysis notes (one per tool) feed this file; planned work
leaves it for `ROADMAP.md`.

## How an entry moves

1. **Collecting** — an owner "take" or an "idea worth stealing" lands here. Each
   newly analysed tool adds itself as a source to existing entries and adds pros and
   cons; it doesn't open a duplicate.
2. **Analysing** — enough sources to compare. Compare the approaches, pick one, name
   the first measurement.
3. **Planned** — the entry becomes a `ROADMAP.md` section, and a line here links to
   it.

An entry should stay small: sources, pros, cons, open questions. Detail belongs in
the tool notes it links to.

## Sources

| Key | Tool | Note |
| --- | --- | --- |
| PA | PoeAncientsPriceHelper | [poe-ancients-price-helper.md](poe-ancients-price-helper.md) |
| RS | RuneshapePriceChecker | [runeshape-price-checker.md](runeshape-price-checker.md) |
| own | our own idea, no prior art yet | — |

## Index

| ID | Candidate | Kind | Area | Sources | Stage |
| --- | --- | --- | --- | --- | --- |
| C1 | [Row stability for the price check](#c1-row-stability-for-the-price-check) | fix | price check | PA | collecting |
| C2 | [Gilding: compare with the ring outside the cell](#c2-gilding-compare-with-the-ring-outside-the-cell) | fix | rune vision | RS | collecting |
| C3 | [Gilding: latch for the panel session](#c3-gilding-latch-for-the-panel-session) | fix | rune vision | RS | collecting |
| C4 | [Find the rune row by cell regularity](#c4-find-the-rune-row-by-cell-regularity) | idea | rune vision | RS | collecting |
| C5 | [Per-run carried set](#c5-per-run-carried-set) | feature | runes | RS | collecting |
| C6 | [Rune ladder and one top-pick row](#c6-rune-ladder-and-one-top-pick-row) | feature | runes | RS | collecting |
| C7 | [Cheap pixel gate before OCR](#c7-cheap-pixel-gate-before-ocr) | idea | OCR cost | PA | collecting |
| C8 | [Turn the widget on by zone](#c8-turn-the-widget-on-by-zone) | idea | OCR cost | own | collecting |
| C9 | ["Don't know" band instead of a guess](#c9-dont-know-band-instead-of-a-guess) | idea | rune vision, matching | RS | collecting |
| C10 | [Robust price fetching](#c10-robust-price-fetching) | fix | prices | PA, RS | collecting |
| C11 | [Pause on focus loss with a grace period](#c11-pause-on-focus-loss-with-a-grace-period) | idea | widget | PA | collecting |
| C12 | [Release a dismissed panel on content](#c12-release-a-dismissed-panel-on-content) | idea | widget | PA | collecting |
| C13 | [Pixel constants relative to the frame](#c13-pixel-constants-relative-to-the-frame) | idea | rune vision | RS | collecting |

Already in `ROADMAP.md`, with prior-art evidence added rather than a new entry:
debug view (§1) ← RS; OCR performance (§4) ← PA, RS; Island Rumours (§5) ← PA, RS;
recipe-table refresh (§6) ← RS; a second price source
(`notes/expedition/EXPEDITION_PRICE_SOURCES.md`) ← RS.

---

### C1 Row stability for the price check
- Sources: [PA](poe-ancients-price-helper.md#row-stability-slot-locking-stack-memory).
  One slot per screen row; an exact read locks it, a fuzzy one needs two agreeing
  reads; a missed read is "no information", not "different item".
- Pros: hardens the one feature that must keep working; renderer-only, on the `y`/
  `height` fractions we already carry; no change to OCR timing.
- Cons: a stale lock could show the previous panel's price; more state in
  `WidgetExpedition.vue`, which is already large.
- Open: how often a single bad read flashes a wrong price today — record OCR
  sequences and count before building.

### C2 Gilding: compare with the ring outside the cell
- Sources: [RS](runeshape-price-checker.md#gilded-rune-detection). Gold fraction of
  the cell's border ring must beat a ring just outside the cell, not the row median.
- Pros: targets the hover tint, the likeliest cause of our "works sometimes"; small
  change inside the classifier.
- Cons: their thresholds were tuned on one resolution; a dense gold background next
  to a cell could suppress a real cage.
- Open: we have no fixture that fails today (cage 87/87). Capture failing frames,
  hovered row first (ROADMAP §2), before changing anything.

### C3 Gilding: latch for the panel session
- Sources: [RS](runeshape-price-checker.md#gilded-rune-detection). Once a cage is seen
  it stays until the panel closes, after a short settling window.
- Pros: hovering a rune can't lose its cage; markers stop flickering.
- Cons: a false positive also sticks; needs a reliable "panel closed / new panel"
  signal (C12 is related).
- Open: does our detector run often enough per panel for a latch to matter?

### C4 Find the rune row by cell regularity
- Sources: [RS](runeshape-price-checker.md#gilded-rune-detection). Try every vertical
  placement, score by equal, square, evenly spaced cells.
- Pros: removes our dependence on the calibrated region ("row height 8–40% of region
  width"), a known confusing failure.
- Cons: the biggest change of the rune-vision candidates; rows 17/19 pass today, so
  the gain is unmeasured.
- Open: try after C2 and C3, as a separate experiment.

### C5 Per-run carried set
- Sources: [RS](runeshape-price-checker.md#per-run-carried-set-and-marking-input).
  Mark runes as taken (hotkey, right-click, or tooltip read); a reset clears the set.
- Pros: turns per-row flags into the answer the player needs; already the stated goal
  (`notes/expedition/EXPEDITION_RUNE_TRACKING.md`, feature 4, not started).
- Cons: manual marking is friction; no reliable "new Expedition chain started" signal
  for the reset.
- Open: start with a mark hotkey and a reset hotkey; is the chain start visible in the
  client log?

### C6 Rune ladder and one top-pick row
- Sources: [RS](runeshape-price-checker.md#rune-priority-ladder-and-top-pick-badge).
  Player-ordered list; weight from position only, so no ties; one badge for the best
  row, only with a clear margin.
- Pros: answers "which row do I take", where our ratings answer "is this rune good".
- Cons: needs a settings UI and stored order; a personal order can be wrong where a
  curated rating isn't.
- Open: seed the order from `rune-ratings.json`; depends on C5 to skip carried runes.

### C7 Cheap pixel gate before OCR
- Sources: [PA](poe-ancients-price-helper.md#panel-open-detection-without-ocr).
  Brightness from a small pixel grid, with hysteresis; OCR only while it's open.
- Pros: idle cost becomes a capture plus a tiny sample, not a ~300 ms OCR; addresses
  the OCR cost the owner feels today (ROADMAP §4).
- Cons: PA's own numbers are marginal (ambient 105 vs panel 101), so it can't stand
  alone; adds a calibration value.
- Open: measure our panel's brightness against busy backgrounds first; overlaps §4
  option A (skip OCR on unchanged pixels).

### C8 Turn the widget on by zone
- Sources: own. Upstream already parses `Client.txt` into `load-zone` entries
  (`renderer/src/web/client-log/client-log-parser.ts`).
- Pros: polling only where Expedition can appear, instead of the owner toggling the
  widget by hand.
- Cons: Expedition encounters appear inside ordinary maps, so zone alone may not narrow
  it; depends on the log path being found.
- Open: which zones host Expedition panels, and whether a log line marks the
  encounter.

### C9 "Don't know" band instead of a guess
- Sources: [RS](runeshape-price-checker.md#ideas-worth-stealing-not-features). A
  middle band between thresholds is reported as unknown.
- Pros: a marginal call degrades visibly instead of being confidently wrong.
- Cons: more "?" on screen; needs UI for the unknown state.
- Open: apply to gilding first (pairs with C2), then near-matches.

### C10 Robust price fetching
- Sources: [PA](poe-ancients-price-helper.md#expedition-price-overlay),
  [RS](runeshape-price-checker.md#pricing-two-sources-with-layered-fallback). Keep
  the last good snapshot, retry fast on failure, isolate failures per category.
- Pros: an outage never blanks prices.
- Cons: touches upstream's `Prices.ts` (a `LOCAL_DIVERGENCE.md` row); stale prices
  shown silently.
- Open: how does upstream `Prices.ts` behave on a failed fetch today?

### C11 Pause on focus loss with a grace period
- Sources: [PA](poe-ancients-price-helper.md#ideas-worth-stealing-not-features).
  Treat "game closed" and "window briefly lost focus" differently.
- Pros: fewer wasted OCR calls; fixed real field reports there (their changelog 3.7.0,
  3.12.0).
- Cons: may duplicate our foreground gate in `main/src/shortcuts/Shortcuts.ts`.
- Open: compare with our gate first.

### C12 Release a dismissed panel on content
- Sources: [PA](poe-ancients-price-helper.md#ideas-worth-stealing-not-features).
  A dismiss holds until the panel's items disappear or a new priced item appears.
- Pros: no timer to tune; also gives C3 its "new panel" signal.
- Cons: depends on OCR reads, so it can't be cheaper than one read.
- Open: does our dismiss behaviour misfire today?

### C13 Pixel constants relative to the frame
- Sources: [RS](runeshape-price-checker.md#ideas-worth-stealing-not-features). Every
  pixel threshold derives from a ratio measured in the same frame.
- Pros: resolution-independent by construction.
- Cons: an audit of `main/src/vision/expedition-runes/`, not a feature.
- Open: list our absolute pixel constants first.
