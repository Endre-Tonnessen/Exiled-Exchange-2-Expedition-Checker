# Rune detection fixtures

Real Runeshape Combinations captures plus hand-dictated ground truth, used by
`specs/vision/expedition-runes/panel-detection.test.ts`.

```
npx vitest run specs/vision/expedition-runes   # grade against the baseline
UPDATE_RUNE_BASELINE=1 npx vitest run specs/vision/expedition-runes  # re-record
```

## What this suite is for

**It measures; it does not gate.** Border detection reads a few pixels of a
stylised in-game frame and is genuinely brittle. Individual cells will be wrong
at any given moment and that is not a broken build. Every run prints an accuracy
table, and the test fails only when a number drops below `baseline.json` — the
accuracy this code has actually reached. Improve something, re-record, and the
new number becomes the floor.

Accuracy as of 2026-09-17 (11 captures, 19 rows, 95 cells):

```
rows 17/19   cell counts 17/19 rows exact   tier 85/87 (97.7%)   cage 87/87 (100%)
```

Two rows are missed entirely, both in `Basic_test_1` — that capture's single-row
crop finds no row at all, which also costs the first row of `rows_cropped_2rows`.
Their cells drop out of the tier/cage denominators, which is why those read 87
rather than 95.

The two remaining tier misses are the `oath` cell in the two graded
`Basic_test_1` rows: it has a real blue frame, drawn *inside* a gilded cage, and
the blue peak in the sampling window reads 0.17 against a `ringFloor` of 0.4.
Not chased yet — understand it before moving that floor.

Current suite (53 captures, 359 graded truth rows and 18 optional ones; equals `baseline.json`, 2026-12-26):
rows 352/359 (+0 phantom), cell counts 301, optional rows found 10/18, tier 151/153, cage 207/216. The last addition,
`full_live_images/runeshape-4k-gilded-{uhtred,medved,vorana}` (own 4K captures: two wrapped rows, one gilded
cell each), scores full marks here (rows 6/6, cells 6/6, tier 30/30, cage 36/36) but shows a fault in the
renderer's slot gilding (FINDINGS R55, "Rune replay" below).

Before it (50 captures, 353 graded truth rows and 18 optional ones, 2026-12-19, after FINDINGS R48): rows 346/353 (+0 phantom), cell counts 295, optional rows found 10/18 (reported, not
gated), tier 121/123, cage 171/180. R48 changed the grading, not the detector: the previous line was
rows 346/359 (+10 phantom), cell counts 296, tier 121/123, cage 171/180, where the 10 phantoms were real rows
the truth left out and 6 of the 13 misses were top rows the capture cuts. Those 18 rows are now `partial` or
`undiscovered` (6 RS top rows marked, 8 RH bottom rows and 4 EA "Undiscovered" rows added, 1 of the EA ones
also partial; every marking checked on the image). Cell counts lost 1 because the EA gems capture's undiscovered rows no
longer pair with its graded rows, which had hidden a 4-cell read of a 3-icon row. The 7 remaining misses
(2 own, EA uniques-04, RH 1920 test01, 2560 test00 and test06, RS 1440p-4's last row) are whole rows by the
image (a cut border is not a cut row). Before R48, after the floor-free
bands and the left-frame fix, FINDINGS R45/R46: rows 346/359 (+10 phantom). Before those two changes, after the
border-aware row stack and the stray-line filter: rows 309/359 (+8 phantom), cell counts 256, tier 121/123, cage
171/180. Before those two changes: rows 275, cell counts 222, phantoms 4. The four new phantoms are each
a cut-off row at the bottom of an RH capture that the truth leaves out (as RH 2560 test04 already had). Cell counts read 201 while rows paired
with truth by index; in-order pairing (below) gives 222 with the detector unchanged. The last addition,
`full_live_images/runeshape-4k-sagas` (own 4K capture, wrapped Saga rows), scores rows 5/8, cell
counts 5/8, tier 18/18, cage 18/18 (FINDINGS R43). The 2026-09-17 block above is the original
11-capture scorecard, kept for the history of the two fixes below.

At the time of the port these read `tier 79/82` and `cage 74/87`. Both moved on
2026-09-17: the cage gain is a real detector fix, the tier gain is partly a fix
and partly four ground-truth cells that turned out to be recording the cage (see
`ground-truth/opulent_rune_example/row_6cells_1x_perfect_chaos_orb.json`).

## Adding a capture

1. **Take the screenshot.** Any crop of the panel works — a single row, several
   rows, or the whole window. Tight single-row crops are the most useful for
   isolating a specific rune or border colour.

2. **Use PNG as is, or convert to BMP.** The loader reads both. PNG (8-bit RGB
   or RGBA, non-interlaced; `specs/support/png.ts`, on `node:zlib`) is for
   captures that must stay byte-identical, such as third-party ones. BMP works
   because `@wokwi/bmp-ts` is already a dependency of this package
   (`HeistGemFinder` decodes `heist-lock.bmp` with it). Neither needs an
   image-decoding dependency of its own. To make a BMP:

   ```powershell
   Add-Type -AssemblyName System.Drawing
   $img = [System.Drawing.Image]::FromFile("in.png")
   $bmp = New-Object System.Drawing.Bitmap($img.Width, $img.Height, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
   $g = [System.Drawing.Graphics]::FromImage($bmp); $g.DrawImage($img, 0, 0, $img.Width, $img.Height); $g.Dispose()
   $bmp.Save("images/group/out.bmp", [System.Drawing.Imaging.ImageFormat]::Bmp)
   ```

   Group related captures in a subfolder; the loader walks recursively and the
   subfolder becomes part of the test's name.

3. **Write the ground truth**, at the same relative path under `ground-truth/`
   with a `.json` extension. Dictate what you can actually see, row by row from
   the top, cell by cell from the left.

4. Run the suite. It reports a new fixture's numbers without failing (no
   baseline exists for it yet), then re-record with `UPDATE_RUNE_BASELINE=1`.

## Schema

```jsonc
{
  "notes": "free text - where the capture came from, what makes it interesting",
  "source": "optional: the file this was derived from, if any",
  "image": "group/capture.bmp",        // .bmp or .png, relative to specs/fixtures/images
  "region": null,                       // or {x,y,width,height} as fractions (0-1) of the image
  "screenHeight": 1440,                 // optional, recorded data only: screen height in px; nothing reads it until scaling is revisited
  "rows": [
    {
      "rewardText": "1x Warding Rune of Hollowing",
      "cells": [
        { "tier": "none", "carriesForward": false, "runeId": "ward" },
        { "carriesForward": true, "runeId": "soul" }
      ]
    }
  ]
}
```

- **`tier`** — in practice `"none"` or `"blue"`: the colour of *this rune's own*
  frame. (`"gold"` and `"purple"` are still accepted by the schema and by the
  detector's type, but neither can occur — see the note below before writing
  one.) **Omit the key entirely when you don't know the colour** and
  that cell is skipped for this check. `"none"` is a claim that the border is
  plain, which is different from not knowing. Filling a missing one in from
  whatever the detector currently reports would make this file agree with the
  code by construction.

  **The name is wrong and is being kept only until the field is replaced.** This
  field records the **frame colour**, and the frame is *not* the rune's tier —
  measured 2026-09-17, see `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` §5.1. The tier is
  carried by the **glyph's ink colour** and is fixed per rune shape; the frame is
  per-panel state that the same rune has in one capture and not in another. Two
  practical consequences when dictating: only `"none"` and `"blue"` occur in
  practice (nothing has a gold or purple *frame* — a gold frame is the cage, and
  belongs in `carriesForward`), and a cell with a purple glyph is `"none"` here
  unless its frame is also coloured.

- **`carriesForward`** — is this cell inside the separate, larger gold cage that
  marks the Remnant's succession pick? Independent of `tier`: a cell can have its
  own blue frame *and* be the caged one. **A row with no cage at all is normal**
  and `false` everywhere is a real answer, not a gap. **Omit the key when the
  cage was never dictated**: the cell is then not graded for it, exactly as with
  `tier`. Don't fill it in from the detector's output.

- **`runeId`** — optional, and **not graded here**. Identity is resolved in the
  renderer from the reward text, never from pixels (see
  `notes/expedition/EXPEDITION_RUNE_TRACKING.md`). It is recorded for the renderer-side tests and
  because it is the most valuable thing in a dictation.

- **`rewardText`** — also not graded here; this suite never runs OCR. Kept for
  the OCR and renderer-join tests. May be omitted on an optional row (below).

- **`partial`** — `"top"` or `"bottom"`: the crop cuts this row's content (its
  text, icons or succession cage), so the row is **optional**. Mark a row only
  after looking at the image: a row whose content is whole and only a border is
  cut is a normal row, and the detector missing it is a real miss.
- **`undiscovered`** — `true` for the game's "Undiscovered" rows (scribbled icons,
  no reward). Also optional.

  Optional rows keep their place in the file (truth rows are paired in order) and
  may have `cells` with empty objects (just the icon count) and no `rewardText`;
  they are how a detected row that the truth would otherwise lack is accounted
  for. Both suites treat them alike: detected is neither a hit nor a phantom,
  missed is not a miss, no cell count, tier, cage or rune grading, and they are not
  in `rows N/M` (M counts graded rows only). The detector suite prints how many
  were found as `opt n/m`. Before this (R48) the truth files disagreed: Runeshape's
  included clipped rows (so they counted as misses), RuneHelper's and Exile
  Appraiser's left them out (so a detection counted as a phantom).

Rows are paired with truth rows **in order**: the pairing with the most rows whose
cell count matches, then the most pairs (`pairRows` in the suite). Truth stores no
row positions, and pairing by index let one missed or phantom row shift every row
after it. Cells within a paired row are matched by index. A count mismatch is
reported as its own number and the paired rows are still graded, because partial
signal is what you want while iterating.

## Provenance

The 11 files here were ported from `own/ocr-playground/fixtures/ground-truth/`, whose
own README has the longer account of how the dictation was done and what was
cross-checked against the poe2db recipe table. Three files there are not ported:
they were never verified (`"skip": true`) on that side either.

`images/external/runeshape-price-checker/` holds six third-party captures from
RuneshapePriceChecker (MIT; licence, file map and decode cross-check in its
`NOTICE.md`), imported 2026-12-10 as byte-identical PNGs. Their truth is ours,
in `ground-truth/external/runeshape-price-checker/`: row text, icon counts and
gilded cells where RS's C# tests state them (`1080p-1`, `1440p-2`, `1440p-6`),
otherwise read from the image with `carriesForward` and `tier` omitted
(`1440p-1`, `-3`, `-4`). `runeId`s come from our recipe table; the two 1x rows once
ambiguous there were filled on 2026-12-11 after the owner checked the icons (see each file's `notes`). Measured on import,
with these in the suite: rows 45/59, cell counts 34/59, tier 85/87, cage 135/144.
The 11 original captures are unchanged; the shortfall is all in the new ones,
which is the point of importing them. `tools/verify-png-decode.ps1` is the
one-off that checks `decodePng` against `System.Drawing` for a new PNG import.

`images/external/runehelper/` holds 28 English captures from RuneHelper (MIT; `NOTICE.md`
there), widths 1280 (7), 1920 (9), 2560 (8) and 3840 (4), imported 2026-12-10 as
byte-identical PNGs. RuneHelper ships text truth only (`qty` and `name` per row), so
`tools/truth-from-recipes.ts` derives the truth in `ground-truth/external/runehelper/`: row
text is theirs, `runeId`s come from our recipe table, and cage and tier are omitted (not
graded). Run it with `node main/specs/fixtures/tools/truth-from-recipes.ts <RuneHelper
truth dir> <out dir>`; its test is `tools/truth-from-recipes.test.ts`. Rows the table
cannot resolve (a plain "Skill: X" that exists at two levels; "Skill Level N:" rows resolve by their level since 2026-12-11) have empty cells,
one per icon counted by eye, and no `runeId`. The "1x" rows were in that group until PR #53
fixed the table to quantity 1; they were re-derived on 2026-12-10 (51 rows without recipe
cells in the RH and EA files, 18 after) and the rune-suite totals did not change. With these in
the suite: rows 264/315, cell counts 193/315, tier 85/87, cage 135/144. Only rows and cell
counts are graded for them (no cage or tier truth), and the new 28 score rows 219/256 and
cell counts 159/256: by width 1280 68/66 and 27/66, 1920 80/83 and 72/83, 2560 44/69 and
38/69, 3840 27/38 and 22/38 (detected/truth; "7/6" means more rows found than truth has).

`images/external/exile-appraiser/` holds 4 English captures from exile-appraiser (MIT; `NOTICE.md`
there), one per panel tab (runes, uniques, currency, gems), imported 2026-12-10 as byte-identical
PNGs. They ship OCR output but no truth, so row text is read from the image and the cells come
from the recipe table as for RuneHelper (`ground-truth/external/exile-appraiser/`); cage and tier
are omitted, clipped and "Undiscovered" rows are left out. The captures include the tab strip,
a scrollbar and a search box, and rows of 6 or more icons are drawn as two bands (icons above,
text below). Each such row is recorded as one row, which an own 4K capture later confirmed in game
(`full_live_images/runeshape-4k-sagas.png`, 2026-12-19; `notes/expedition/FINDINGS.md` D3, R43). Measured on import: rows 10/36, cell counts 6/36
(runes 5/10 and 5/10, uniques 0/11 and 0/11, currency 3/10 and 0/10, gems 2/5 and 1/5), so with
everything in the suite: rows 274/351 detected, cell counts 199/351, tier 85/87, cage 135/144. Since the phantom split (see Vision snapshots) the same run reads rows 270/351 (+4 phantom).

`own/ocr-playground/fixtures/PANEL_GEOMETRY_NOTES.md` is worth reading before tuning
any threshold — it records the measurements *and* the confident wrong diagnoses
this work has already made once.

## Vision snapshots

`vision/<image path>.vision.json` holds the detector's own output for every image (53 files), so
renderer tests, which cannot load OpenCV, can replay the vision step. Same layout as `ocr/`.
Schema (`schema: 1`): `image`, `width`, `height`, `region` (the fractions the suite passes) and
`result` (`RuneDetectionResult` without `elapsed`, so the file is deterministic). The suite compares
each snapshot to a fresh run and fails on any difference; `UPDATE_RUNE_BASELINE=1` rewrites them
together with `baseline.json`. Re-record only for a deliberate detector change and review the diff.

The suite's `rows` figure is `rowsFound = min(detected, truth)`; detections beyond the truth count are
printed as `(+N phantom)`. Measured 2026-12-10: rows 270/351 (+4 phantom), the four being RH 1280/test03,
test05 and 2560/test02, test04 (7 detected, 6 in truth). The old figure, 274, counted them as hits.
Truth stores no row positions, so the figure is a ceiling on rows actually right; the replay test
joins by position and is the honest count.

## OCR snapshots

`ocr/<image path>.ocr.json` holds our own Windows OCR output for every image under `images/`
(53 files, `external/` ones included), so a test can replay the OCR step without Windows or the
game. Over the 53 fixtures the replay (`renderer/specs/expedition-check/ocr-replay.test.ts`, floor in
`ocr-baseline.json`) matches 328 of 365 truth rows, exact quantity on 326, 37 missed, 45
phantom lines, 0 truth rows unparsable (summed from `ocr-baseline.json`, 2026-12-26). This scores parsing only: production also resolves
names to prices, which can rescue near-misses, so 328/365 is a lower bound on rows priced in play. Imported fixtures that score low are expected; the
baseline records scores, not answers. Regenerate from the repo root, on Windows only:
`node main/scripts/record-ocr-snapshots.mjs`. The script runs the same bridge as production
(`main/src/vision/windows-ocr-recognize.ps1`, same arguments, image unscaled) and fails on any
`ok:false`.

Schema (`schema: 1`): `image`, `width`, `height`, `recordedUtc`, `windowsBuild`, `engineLanguage`,
`bridgeSha256` (SHA-256 of the .ps1 with CRLF normalised to LF, so it matches the committed blob), and `lines[]` with `text` and `words[]` (`text`, `x`, `y`, `width`,
`height`). Field names follow exile-appraiser's snapshot schema where they overlap (`schema`,
`lines[].words[]`; MIT, see `images/external/exile-appraiser/NOTICE.md`). The snapshots under `ocr/external/` are
our OCR output derived from third-party images; the `NOTICE.md` in the matching
`images/external/*/` folder covers them.

- `lines` are the bridge's raw output: `normalizeQuantityPrefix` is not applied, so a replay runs
  the repair itself and a change to it shows up. Misreads such as `IX` or `lx` for `1x` are
  therefore expected.
- `engineLanguage` is what the engine reported. The engine takes the Windows user-profile
  language and the DevVM has only en-GB, so these were recorded with "English (United Kingdom)"
  rather than en-US; the script accepts any English. Re-record on an en-US machine before
  trusting dictionary-dependent differences.
- The bridge does not escape control characters: `external/exile-appraiser/runeshape-runes-en-03.png`
  returns raw BEL (0x07) inside strings. The recorder escapes them to `\u0007`, so they sit in
  the snapshot as real characters once parsed.

Each row's `strip` (Task 6) also carries `goldProfile`: 96 bins across the strip, each the peak
per-column share of gold-band pixels (hue 20-32, S >= 100) down the icon zone. The strip runs from the
first cell's left edge to the last cell's right edge, reaching 12% of a cell width outward on both sides
(a cage's bars sit outside the cell box: the last cell of RS 1440p-6 has its right bar 5-6 px beyond
it). The brief asked for the top and bottom border rows; those were measured first and are weak (mean
gold share on caged cells 0.01-0.20 against 0.00-0.02 plain), whereas a cage is two vertical bars. The
renderer cuts the profile into the recipe's N slots (`rune-slots.ts`).

Detector cost (I-6), median of 20 runs on `full_live_images/full_uncropped_5rows.bmp` (472x520), run
before and after the profile, interleaved, three repeats: 4.1 / 4.0 / 4.3 ms before, 4.8 / 4.3 / 4.6 ms
after, so about +0.4 ms (+8%). Measured with a throwaway test, no timing gate is committed.

## Panel locator and scaling (Task 7)

**Locator** (`locatePanelColumns` in `panel-detector.ts`): the strongest column step (span 3, contrast 30,
RuneHelper's idea) in the right part of the crop is taken as the panel's right frame; the left frame
is looked for only when the right one was found. The crop is only narrowed when the right edge sits
left of 0.90 of the width, and the strip behind it is a uniform surround (range <= 100 over 16 px in half the rows; an
internal edge has panel content there, synthetic test `plausibility guard`), so a tight crop is
not touched: all 49 vision snapshots, the rune suite
(270/351 +4 phantom, cells 199, tier 85/87, cage 135/144) and the replay baseline are unchanged. Measured
on the 49 fixtures: tight crops put the step at 0.92-1.00 of the width; padded 20% / 10% (RuneHelper's
offsets) with dark (15-70) or bright (150-240) noise it lands within 4-6 px of the true edge in every
one. Row heights are then measured against the panel's width, or, when the left frame is not found,
against the width right of 0.30 of the crop; that row-line scan runs from 0.30 to the right margin
(it used to stop at 0.70, mirroring the raised left edge; both spans measured identical on the 15 loose
crops and 49 snapshots, so the span that matches the rule was kept).

Loose-crop tests (`loose crop (...) surround`, seeded noise, five fixtures: own 5rows, own 3rows, own
opulent 2rows, RS 1440p-1, RH 1920/test03): dark and bright must stay within 1 row of the tight score,
rows found, cell counts and phantoms. Before the locator 12 of 15 variants failed (bright 0/4 rows
on 5rows); now dark and bright pass, 10 of 10. **Known limit:** a busy surround (24 px blocks of
10-230 plus grain) has step edges as strong as the frame, so the right edge is missed on 3 of the 5
(1/3, 2/5 and 1/5 rows found against 3, 5, 5 tight; the earlier "1/4, 1/2, 2/4" was mis-recorded); only the phantom bound is held for it. A dark
left surround next to the panel's own dark left side has no real edge: it is found at share 0.2 (the
threshold, set from the three dark fixtures that need it), and a left edge is only trusted once the
right one is found.

**Scaling to 1440 was tried and REMOVED** (owner, final review). Revisit it when the detector's pixel-sized constants are made scale-relative. The code scaled the crop by `1440 / screenHeight` (INTER_AREA down, cubic up) before detection; it shipped opt-in only and is deleted, with its `EE2_SCALE_TEST` test plumbing. The `screenHeight` field stays in the ground truth as recorded data, unused until then. The measurement it was removed on (the
`screenHeight` values in the ground truth: RuneHelper from the folder width at 16:9, 1280 -> 720,
1920 -> 1080, 2560 -> 1440, 3840 -> 2160; RuneShape from the file name, 1080p and 1440p; own and
exile-appraiser unset, so unscaled), rows found / cell counts, old -> new:

| group | rows | cells |
|---|---|---|
| RH 1280 (x2.00) | 66 -> 33 | 27 -> 1 |
| RH 1920 (x1.33) | 80 -> 35 | 72 -> 17 |
| RH 2560 (x1.00) | 42 -> 42 | 38 -> 38 |
| RH 3840 (x0.67) | 27 -> 30 | 22 -> 11 |
| RS (1080 x1.33, 1440 x1.00) | unchanged | unchanged; cage 48 -> 44 with linear upscaling |
| own, EA | unchanged (unscaled) | unchanged |

TOTAL rows 270 -> 195. The 2560 group is unchanged because its scale is 1, so its 3 strips for about
9 text rows (test00) are not a scale problem. Linear instead of cubic upscaling was tried once and was
no better (1280 40 rows / 0 cells). Likely cause, not verified: the sizes are mostly fractions
already, and resampling changes the 4 px row border that the line test and the contiguous-stack gap
(`max(6, 15% of a row)`) are written around.

Detector cost (median of 20, same throwaway method as above, locator on): 5.6-5.9 ms on
`full_uncropped_5rows` (472x520) of which the locator is 0.5-0.6 ms (about +10%; the figure above was
4.0-4.8 ms on an earlier, quieter run, so compare the locator share, not the totals). The largest
image, RH 3840/test02 (1018x1099): 20.6-21.7 ms, locator 2.0 ms; with the scale to 1440 on (x0.67)
22.8-23.4 ms.

## Rune replay

`renderer/specs/expedition-check/rune-replay.test.ts` replays the recorded OCR and the recorded
vision (both snapshot kinds above) through the renderer's own rune path, as `WidgetExpedition.vue`
runs it: lines that survive `parseLine` are eligible, `joinEligibleRows` pairs them with strips by
vertical position, `resolveRowRunes` names the cells. No OpenCV, no game. Each OCR line's box
becomes region fractions using the vision snapshot's `region` (the whole image where the truth says
null). Floors live in `rune-replay-baseline.json` (per group and TOTAL); the test fails only when a
number gets worse (`phantomStrips` and `textWrong` fail when they rise). Re-record with
`UPDATE_RUNE_REPLAY_BASELINE=1 npx --no -- vitest run specs/expedition-check/rune-replay` from
`renderer/`; it prints old -> new per group.

Columns, each with a fixed denominator so later changes compare fairly:

- `truthRows`: truth rows whose `rewardText` parses (351, as in the OCR replay). `matched`: those an
  OCR line matched (313).
- `joined`: matched rows that got a strip, of `matched`.
- `countRight`: joined rows whose strip has the truth's cell count, of `joined`.
- `runesRight`: gradable matched rows (truth has rune ids, `runesGraded`) where every predicted
  runeId equals truth, strip or not (name-first). **Redefined in Task 5**: before it counted joined
  rows only (an unjoined row was wrong), so the old 182 and the new 294 are not comparable.
  `runesRightJoined` is the like-for-like successor: `runesRight` among rows that got a strip
  (182 under the old rule; 195 now, because resolveRecipe with the count hint beats the old lookup).
- `gildGraded`: every truth slot with a defined `carriesForward`, over matched rows, joined or not.
  `gildRight`: the slot's predicted value equals truth; a missing strip or cell counts as wrong.
  Only the own and RS fixtures carry gilding truth.
- `phantomStrips`: strips with at least one cell that no eligible text row claimed, except those
  above the first or below the last claimed strip that the truth's optional rows account for: truth has
  no positions and a clipped row's text is cut, so this goes by order, up to the number of optional
  truth rows before its first graded row and after its last (`excusedStrips`). Optional rows between
  graded rows excuse nothing. Optional rows (see Schema) are also left out of `truthRows`, `matched`,
  the join, count, rune and gilding grading; an OCR line for one is still matched to it, so it does
  not take a graded row's place.
- `textUnique`: matched rows where the reward text alone leaves exactly one recipe (name, level and
  quantity as the old `lookupCombination` did them, but without its cell-count filter). `textWrong`: of
  the `textGraded` unique rows that are gradable, those whose recipe runes differ from truth.

Task 6 slot gilding, measured on the 135 truth slots that have a strip passing the pitch check (32
gilded, 103 plain; the 30 slots of unjoined rows have no strip). Per-slot score = the weaker of the left
and right edge peaks of the equal-width slot (see `rune-slots.ts`): plain min 0.00 / max 0.02, gilded
min 0.00 / p10 0.33 / median 0.50 / p90 0.52 / max 0.55, 4 of the 32 below 0.10 (RS 1080p-1, whose thin
cage peaks 0.19-0.20 on one side and 0.04-0.08 on the other). Thresholds: >= 0.10 gilded, <= 0.03 plain,
between them null. The slot pitch check is 0.45-1.5 band heights, not the brief's 0.6-1.5: the true
pitch of the 199 joined rows whose cell count equals the recipe's runs 0.53-1.13 (p10 0.54, median
0.94), and 61 of them, the 6-8 rune rows, sit below 0.6, so 0.6 would null them all. Gilding when the cell count equals the recipe's (own / RS / TOTAL gildRight):
cells only 82 / 45 / 127; profile only 81 / 51 / 132; either (the shipped rule) 82 / 51 / 133. A strip whose
cell count differs is cut only when its width agrees with N times its own cells' pitch (median spacing)
within 0.08 (fix round; a strip one cell short would otherwise get shifted slots). On the 15
count-mismatched joined rows that ratio is 0.64-0.90 (short) or 1.14-1.19 (one extra), so all 15 now read
null; a one-cell strip cannot give a pitch and is never cut. Rows
whose cell count differs gain nothing in this corpus (no gradable gilded slot among them); the gain
is all in count-agreeing rows the cell classification misses (RS 1440p-6's last slot, five rows).
Remaining gap, by choice (owner: null is an acceptable answer, correctness over coverage): a row
whose cell count differs now gets no slot gilding unless its strip width agrees with N cell pitches, and
a one-cell strip never does; the 0.08 tolerance was picked once from the measured gap and not tuned to
win rows back. A strip of the right extent that merely mis-split its cells is still cut, which is
the intended case. Caveat: the thresholds were fit and scored on the same 135 slots, and the RH groups have no gilding
truth, so false positives there are unmeasured (plain slots are only measured in own and RS).

Current TOTAL (2026-12-26, with the three gilded 4K captures; `rune-replay-baseline.json` is authoritative):
truthRows 359; matched 322; joined 296; countRight 279; runesRight 307/308 (`runesRightJoined` 284); gildRight
207/222; textUnique 302 (textWrong 0); runesWrong 0; **gildFalsePos 3**; phantomStrips 1. The 3 are a known fault,
not an accepted level: the plain Opulent cell of each Greater Orb row reads as gilded (FINDINGS R55), and
probably most plain Opulent cells in the captures without gilding truth. The ceiling goes back to 0 with the fix.

Before them (2026-12-19, after FINDINGS R48): truthRows 353;
matched 316; joined 290; countRight 273; runesRight 301/302 (`runesRightJoined` 278); gildRight 174/186;
textUnique 296 (textWrong 0); runesWrong 0; gildFalsePos 0; phantomStrips 1. R48 changed the grading, not
the detector: the 6 RS top rows (cage cut by the capture) are optional and no longer count (truthRows 359 ->
353, gildGraded 206 -> 186), and 8 of the 9 phantom strips sat where the truth has an optional
row (RH bottom rows, EA undiscovered rows). joined, countRight and gildRight are unchanged: the optional rows
never joined or were never right. Before R48 (after the floor-free bands and the left-frame fix, R45/R46):
truthRows 359; matched 322; joined 290; countRight 273; runesRight 307/308 (`runesRightJoined` 278); gildRight
174/206; textUnique 302 (textWrong 0); runesWrong 0; gildFalsePos 0; phantomStrips 9. Those two moved joined
251 -> 290, countRight 233 -> 273 and nothing else.
Before them, after the stray-line filter:
truthRows 359; matched 322; joined 251; countRight 233; runesRight 307/308 (`runesRightJoined` 243); gildRight
174/206; textUnique 302 (textWrong 0); runesWrong 0; gildFalsePos 0; phantomStrips 9. The stray-line filter
(a dark line with a body of 1-2px is not a row border; FINDINGS R43) moved joined 239 -> 251, countRight
221 -> 233, gildRight 156 -> 174 and phantomStrips 10 -> 9, and found all four wrapped Saga rows of the own 4K
capture (RH 1920 test02/03/05, 2560 test03 and 3840 test00 also gained). Before it, the row stack moved
joined 212 -> 239 and countRight 195 -> 221 and nothing else (detector suite: rows 275 -> 302, cell counts
222 -> 248, phantoms 4 unchanged; RH 2560 test00/05/07, RH 3840 test01, RS 1440p-3). Its rule: bands
separated only by border-dark rows are consecutive, whatever the border's thickness (borders measure
0.015-0.016 of the width, 10-16px at 2560-4K, where the old 4px-based gap limit split the stack).

Final numbers after Task 7 (the per-group figures below are from then), TOTAL: truthRows 351; matched
313; joined 206/313; countRight 189/206; runesRight 294/296 (`runesRightJoined` 195); gildRight 133/165;
phantomStrips 10; textUnique 292/313 (textWrong 0/289). Per group:

| group | truthRows | matched | joined | countRight | runesRight/graded | runesRightJoined | gildRight/graded | phantom | textUnique |
|---|---|---|---|---|---|---|---|---|---|
| own | 19 | 18 | 16 | 16 | 18/18 | 16 | 82/90 | 0 | 17 |
| EA | 36 | 36 | 7 | 5 | 32/32 | 7 | 0/0 | 0 | 30 |
| RH 1280 | 66 | 37 | 20 | 12 | 31/32 | 17 | 0/0 | 3 | 31 |
| RH 1920 | 83 | 77 | 71 | 67 | 70/71 | 64 | 0/0 | 3 | 70 |
| RH 2560 | 69 | 68 | 40 | 40 | 68/68 | 40 | 0/0 | 3 | 68 |
| RH 3840 | 38 | 38 | 26 | 23 | 38/38 | 26 | 0/0 | 1 | 38 |
| RS | 40 | 39 | 26 | 26 | 37/37 | 25 | 51/75 | 0 | 38 |

How the numbers moved, in order (each task's own gain is in its README section above or its PR):

| step | what moved |
|---|---|
| Task 3 (baseline) | joined 206, countRight 189, runesRight 182/296, gildRight 127/165, phantom 10, textUnique 273/313 |
| Task 4 (`resolveRecipe`) | textUnique 273 -> 292 (EA 28 -> 30, RH 1280 28 -> 31, RH 1920 66 -> 70, RH 2560 66 -> 68, RH 3840 30 -> 38); textWrong 0/289 |
| Task 5 (name-first) | runesRight 182 -> 294/296 (redefined, see above); like-for-like `runesRightJoined` 182 -> 195; the nearest-band-above rule is capped at 0.25 text heights (it rests on 4 rows) |
| Task 6 (gold profile) | gildRight 127 -> 133/165 (RS 45 -> 51); 0 of 15 count-mismatched rows shifted |
| Task 7 (locator) | no baseline moved; cost below |

Joined stayed at 206 of 313 through Task 7: the rest was vision recall, which neither name-first nor the
locator changed. The border-aware row stack (2026-12-19, above) took part of it back; RH 2560 test00 went
from 3 strips to 7 for its 10 rows.

Detector cost (I-6), last measured with the locator on: about 5.7 ms median on the 472x520 capture, 20.6-21.7 ms on the
largest (1018x1099). The Task 6 profile added about 0.4 ms, the locator 0.5-0.6 ms. Throwaway
measurements, no timing gate; the rune detector runs only with rune tracking on.
