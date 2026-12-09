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
| EC | ExileCompass | [exilecompass.md](exilecompass.md) |
| EL | exile-leveling (PoE1 only) | [exile-leveling.md](exile-leveling.md) |
| EP | ExilePact2 | [exilepact2.md](exilepact2.md) |
| BR | braseidon's Exiled Exchange 2 fork | [braseidon-exiled-exchange-2.md](braseidon-exiled-exchange-2.md) |
| PP | poe2pricer | [poe2pricer.md](poe2pricer.md) |
| RC | poe2-ritual-checker | [poe2-ritual-checker.md](poe2-ritual-checker.md) |
| XH | XileHUD | [xilehud.md](xilehud.md) |
| MW | MrW Overlay for POE 2 | [mrw-overlay-poe2.md](mrw-overlay-poe2.md) |
| RH | RuneHelper (+ fork expeditionWiz) | [runehelper.md](runehelper.md) |
| EA | ExileAppraiser (cloned, not analysed yet) | — |
| own | our own idea, no prior art yet | — |

## Next: a consolidation pass, one feature at a time

The notes have run ahead of this file. Most tool notes still have a blank "Owner's
verdict", and PP and RC aren't merged into any entry below yet. One session per
feature: read every tool note's section on that feature, gather what they know into
its entry here (sources, pros, cons, measurements, open questions), have the owner
mark the verdicts, then write a concrete implementation plan as a `ROADMAP.md`
section. The quest tracker (C14) went first and is done (2026-12-08). Next come the gilding and rune-chain
entries (C2–C5, which PP bears on), Island Rumours (§5) and Ritual (§13, PP and RC).
Ready-to-paste session prompts: `notes/plans/session-prompts.md`.

XH (analysed 2026-12-08) is also not merged into any entry yet. It bears on C14 and on
the stash-search builder, and raises two new ideas: a mod tier/weight panel and a
local sales-history archive.

MW and RH (analysed 2026-12-08) aren't merged in either. Both bear on Expedition (C4–C6,
C10, ROADMAP §2, §4 and §6). RH has a recipe scraper for the §6 gap, and MW a data-refresh
pipeline. MW adds an Expedition choice history and is a second source for the mod-panel
idea. **Licence question for the owner:** MW's NOTICE marks poe2db data as CC BY-NC-SA
3.0, which our "poe2db is free to bundle" rule doesn't account for (see
[mrw-overlay-poe2.md](mrw-overlay-poe2.md#licences-and-a-question-for-our-own-rule)).

## Index

| ID | Candidate | Kind | Area | Sources | Stage |
| --- | --- | --- | --- | --- | --- |
| C1 | [Row stability for the price check](#c1-row-stability-for-the-price-check) | fix | price check | PA | collecting |
| C2 | [Gilding: compare with the ring outside the cell](#c2-gilding-compare-with-the-ring-outside-the-cell) | fix | rune vision | RS | collecting |
| C3 | [Gilding: latch for the panel session](#c3-gilding-latch-for-the-panel-session) | fix | rune vision | RS | collecting |
| C4 | [Find the rune row by cell regularity](#c4-find-the-rune-row-by-cell-regularity) | idea | rune vision | RS | collecting |
| C5 | [Per-run carried set](#c5-per-run-carried-set) | feature | runes | RS | collecting |
| C6 | [Rune ladder and one top-pick row](#c6-rune-ladder-and-one-top-pick-row) | feature | runes | RS | collecting |
| C7 | [Cheap pixel gate before OCR](#c7-cheap-pixel-gate-before-ocr) | idea | OCR cost | PA, EP | collecting |
| C8 | [Turn the widget on by zone](#c8-turn-the-widget-on-by-zone) | idea | OCR cost | own | collecting |
| C9 | ["Don't know" band instead of a guess](#c9-dont-know-band-instead-of-a-guess) | idea | rune vision, matching, quests | RS, EP | collecting |
| C10 | [Robust price fetching](#c10-robust-price-fetching) | fix | prices | PA, RS | collecting |
| C11 | [Pause on focus loss with a grace period](#c11-pause-on-focus-loss-with-a-grace-period) | idea | widget | PA | collecting |
| C12 | [Release a dismissed panel on content](#c12-release-a-dismissed-panel-on-content) | idea | widget | PA | collecting |
| C13 | [Pixel constants relative to the frame](#c13-pixel-constants-relative-to-the-frame) | idea | rune vision | RS | collecting |
| C14 | [Campaign quest tracker](#c14-campaign-quest-tracker) | feature | new widget | EP, EC, EL, XH, MW | planned |
| C15 | [Side price panels](#c15-side-price-panels) | feature | price check | BR | collecting (owner's verdict pending) |
| C16 | [Price-check filter tweaks and fixes](#c16-price-check-filter-tweaks-and-fixes) | fix | price check | BR | collecting (owner's verdict pending) |
| C17 | [Conflict dry-run before an upstream merge](#c17-conflict-dry-run-before-an-upstream-merge) | idea | fork upkeep | BR | collecting (owner's verdict pending) |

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
- [EP](exilepact2.md#quest-tracker-hide-under-game-panels): a few small pixel patches
  per game panel, with a vote (3 must match) instead of one average. More robust than
  PA's single brightness value; the cost is re-measuring after a UI patch.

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
- [EP](exilepact2.md#ideas-worth-stealing-not-features): the same principle for quests
  — "unknown" when the log can no longer show a quest, and "probably done" on inferred
  results.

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

### C14 Campaign quest tracker
- Sources: [EP](exilepact2.md#quest-tracker-log-driven-progress),
  [EC](exilecompass.md#campaign-guide-poe2-with-auto-progress),
  [EL](exile-leveling.md#route-script-and-compiler) (PoE1, approach only). The findings
  across all three are in `ROADMAP.md` §11.
- Pros: fixes a real friction (missed permanent rewards); upstream already tails and
  parses most of the needed log lines; EP's design (MIT) is complete and documented.
- Cons: the data is hand-curated and goes stale each patch; +skill-level rewards aren't
  in the log; NPC-talk steps stay manual.
- Also: [XH](xilehud.md#levelling-route-guide) (reward totals, jump-ahead, zone levels)
  and [MW](mrw-overlay-poe2.md) (area-code keyed notes; login line as a character
  boundary).
- **Consolidated 2026-12-08.** The technical comparison and measured log facts are in
  [notes/quest-tracker/PRIOR_ART_TECHNICAL.md](../quest-tracker/PRIOR_ART_TECHNICAL.md).
- **Owner's verdicts:**
  - **Take:** EP's evidence engine; EC's route, marker and rewards (re-keyed to area
    codes, per character); EL's validated-data approach (on trial); XH's ideas.
  - **Skip:** OCR, pixel panel checks, timers, XH's Quest Passives list.
- **Decided:**
  - data: EP quests + EC route + poe2db, all usable;
  - per-character tracking: login boundary, first name, dropdown;
  - skill-level rewards: not in the log, so a manual tick.
- **Design:** [notes/quest-tracker/DESIGN.md](../quest-tracker/DESIGN.md) (approved).
  Status: **planned**, in ROADMAP §11.

### C15 Side price panels
- Sources: [BR](braseidon-exiled-exchange-2.md#side-price-panels-uncut-gem-ladder-currency-families).
  An uncut gem shows its price at every level; currency shows its whole family's prices.
- Pros: same codebase under MIT, so it's a cherry-pick; mostly new files; nothing on our
  side or upstream's touches `RelatedItems.vue` since their base.
- Cons: one more `LOCAL_DIVERGENCE.md` row to maintain; their rune grouping may not match
  our recipe table.
- Open: cherry-pick after the next upstream merge.

### C16 Price-check filter tweaks and fixes
- Sources: [BR](braseidon-exiled-exchange-2.md#filter-and-search-tweaks). Max Req.
  Level, every resistance searchable, granted-skill implicits, fractured fill, small-roll
  exact search, chat-linked items, a clickable rarity badge.
- Pros: small commits, each with its own spec; the rarity badge would retire our ledger
  row 2.
- Cons: twelve files also changed upstream since their base, so expect manual conflict
  resolution; each needs a ledger row and a check in game.
- Open: which ones the owner actually wants.

### C17 Conflict dry-run before an upstream merge
- Sources: [BR](braseidon-exiled-exchange-2.md#ideas-worth-stealing-not-features).
  `git merge-tree --write-tree` first; merge only if clean; rebuild the index files;
  print the checks to run.
- Pros: makes the `LOCAL_DIVERGENCE.md` sync procedure safer and faster; matters more as
  cherry-picks (C15, C16) add ledger rows.
- Cons: a script to maintain; ours must run on the `sync/<tag>` merge of an upstream
  tag (no `master` mirror since 2026-12-08; see `LOCAL_DIVERGENCE.md`).
- Open: none beyond writing it.
