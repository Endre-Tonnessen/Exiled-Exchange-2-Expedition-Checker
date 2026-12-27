# Expedition — start here

Entry point for any work on the Expedition features. Moved out of `CLAUDE.md`
(2026-12-15) so that file, which every agent session loads, stays short. The hard
rules are repeated in `CLAUDE.md`'s "Expedition" section; the detail is here.

Two separate features sharing one screenshot. In reading order:
`EXPEDITION_LEAGUE_MECHANIC.md` (the game), `EXPEDITION_CHECK.md` (the price check),
`EXPEDITION_RUNE_TRACKING.md` (the rune layer: why it's shaped this way, what's open).
Alongside them, `EXPEDITION_STRATEGY.md` is player-facing game knowledge rather than a
spec — it constrains no code, but records what the mechanic actually rewards.
`AUDIT.md` holds the sourced evidence for the game facts and the in-game check list.
`FINDINGS.md` (open bugs and risks) and `main/specs/fixtures/README.md` (measured
scores, replay numbers) hold the measurements. `EXPEDITION_OCR_PERFORMANCE.md` is the
OCR timing analysis and `EXPEDITION_PRICE_SOURCES.md` covers the price data. Player
guide: `guides/expedition-price-check.md`. What is planned but not built: `ROADMAP.md`.

## The two features

### 1. Price check — works, and must keep working

OCRs the reward column and shows a live price per row. **This is the hard
constraint on all rune work:** it currently works 100% and must behave
identically — same timing, same accuracy — whether rune tracking is on, off, or
broken. Windows-only (`Windows.Media.Ocr` via a PowerShell bridge).

Path: `Shortcuts.ts` → `GameWindow.screenshot()` → `WindowsOcr.ts` (main thread,
subprocess) → `MAIN->CLIENT::ocr-text`. Only **text** crosses to the renderer.

### 2. Succession runes — experimental, off by default

Names each row's runes and flags which are worth propagating. Split across the
process boundary on purpose:

- **Vision** (`main/src/vision/expedition-runes/`) runs on the **worker thread**
  where OpenCV already lives. Takes pixels, finds the panel's frame inside a
  loose region (the locator), returns geometry, frame colours and which rune
  slots are gilded. Knows nothing about text, recipes or prices.
- **Identity** (`renderer/src/web/expedition-check/rune-identity.ts`) is
  name-first: `resolveRecipe` picks the recipe from the OCR text alone, no
  pixels. Ambiguous text (an L0/L20 skill pair) gives no runes unless the
  strip's cell count separates the candidates.

They are joined in the renderer **by vertical position** (`row-join.ts`), both
reporting fractions of the same captured region. Each `parseLine`-eligible text
row gets at most one strip: the one containing its centre, else the nearest
band above within 0.25 text heights. The strip supplies only the count hint and
the frame colours. Gilding is one answer per rune slot for the whole panel
(`gildedColumns`, voted by all rows in `gilded-columns.ts`) and goes to every
named row, with or without a strip; `trustedColumns` drops it when most rows'
cell counts disagree with their recipes. So neither waits on the other: detection
runs on the worker while OCR runs in its subprocess, from one shared screenshot
(so they can't describe different frames). Separate IPC event
(`MAIN->CLIENT::expedition-runes`), separate settings toggle.

**The off-switch is on the request, not the display.** With `trackRunes` unset,
`detectRunes` is false and no detection work happens at all. Keep it that way.

## Facts that are easy to get wrong

- **Screenshots are BGRA**, not RGBA (see the CHANNEL ORDER comment in
  `main/src/vision/expedition-runes/rune-vision.ts`). Swap them and
  red/blue trade places, so every gold gilded frame reads as blue. Hue bands are
  on OpenCV's 0–179 scale, so use `COLOR_BGR2HSV`, not `_FULL`. Pinned by
  `main/specs/vision/expedition-runes/channel-order.test.ts`.
- **Gilding belongs to a slot of the Remnant, not to a cell:** every row of a panel is
  gilded in the same columns (GGG's 0.5.4 patch notes, "Remnants now randomly choose
  which Rune slot will propagate"; holds in every capture). So never judge one cell alone.
- **Only gilded runes propagate**, and **a row can have several.** Published
  guides say one per Remnant and are wrong — `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md`
  records the correction. Never store "the caged rune" as a single value; an
  earlier version did and silently dropped the rest. The owner has seen it in
  play: every gilded rune in a row propagates to all later remnants in the
  chain. RuneShape 1440p-6 has rows with several gilded cells (pinned by
  `rune-replay.test.ts`); no OWN capture does yet, so add one when seen. **A panel can also
  have none**: an atlas node can switch propagation off (mechanic doc §4).
- **Gilding, as measured:** replay `gildRight` 1451/1557 slots, no false gilded, the rest
  unread (2026-12-26; current figures in `main/specs/fixtures/README.md`). The limits were
  set and scored on the same captures, and darker, brighter or smaller ones lose cells
  (`notes/expedition/FINDINGS.md` R58, R59). `null` is an accepted answer: correctness over
  coverage.
- **Identity resolves from the recipe table, not pixels** (37/52 vs 3/52 on the
  playground's fixtures). The dHash matcher was deliberately not ported, so no
  sprite assets ship. Names no longer depend on vision (replay 307/308 gradable
  rows named, 2026-12-26; `runesWrong` 0 and `gildFalsePos` 0 are pinned as ceilings in
  `rune-replay-baseline.json`).
- **A row is only detected when its height is 8–40% of the panel's _width_.** When
  the locator finds the right edge but not the left, the "width" is the scanned width,
  which skips the left 30% (0.7x the width; `PANEL_LEFT_SEARCH_TO` in `panel-detector.ts`). The panel's frame is found inside
  the region only when a dark or bright surround sits right of it (a busy one still
  misses), so an over-wide calibration can still yield zero rune rows while prices keep
  resolving — a confusing failure worth suspecting early (the widget now shows a hint). There is no resolution
  scaling: it was tried and removed (rows found 270 to 195, FINDINGS R33).
- `rune-ratings.json` lives in `renderer/public/data/expedition/` rather than
  being bundled, meant to stay editable in an installed build. **It does not**
  (docs audit, 2026-12-10): `renderer/dist` is packed inside `app.asar`
  (`main/electron-builder.yml`), so an installed build has no loose file to edit.
  An override in the user data folder is on the ROADMAP §18 list. It's opinion;
  most runes are deliberately `unrated`.
- `ExpeditionRow.vue` is rendered by both the widget and the settings preview,
  so the preview can't drift. Presentation rules live in `rune-display.ts`,
  parameterised by mode.

