# Detector fixtures, tests and known defects

Moved out of `ROADMAP.md` §2, §3 and §7 on 2026-12-15 to keep that file a short plan. Those sections keep their numbers there, with status; the detail is here. `§N` elsewhere means a ROADMAP section.

## §2. More rune-detection fixtures

The highest-value, lowest-risk item on this list. Adding captures costs an hour
and immediately sharpens every number above. See `main/specs/fixtures/README.md`
for the schema and the PNG→BMP recipe.

Specific gaps, roughly in order of value:

- ~~**The 5 undictated cells.**~~ Done 2026-09-17 — the tier denominator is now
  87, the same as the cage one.
- **The 3 unported playground fixtures.** `FullWindowsWith9plus...`,
  `ManyModifersandLongName3...` and `PlayerSkills2ManyModifers` are the hard
  cases — 7 rows, two-line rows, a garbled title bar. They were never verified on
  the playground side either (`"skip": true`), so porting them means dictating
  them from scratch. They're where the interesting failures live.
- **Captures the current set has none of:** a panel with no cage anywhere, a
  hovered row (the game tints a whole row gold on hover — `classifyRowCells`
  defends against exactly this and nothing tests it), a panel where the blue
  frame sits on a rune *other* than the caged one and other than
  stone/power/oath (the four captures have only those three, which is why what
  the blue frame means is still open — see item 8), and a 4K/non-1080p capture.
  A purple *border* is no longer on this list: measurement says none exists, and
  the frame only ever comes up plain or blue.

## §3. More tests around what already exists

- **`digitFold` has no direct test** (`renderer/src/web/expedition-check/parsing.ts`).
  It's exercised only indirectly through `price-match`.
- **`stripTrailingStackCount`'s OCR-confusion arm is untested** — the
  `TRAILING_BARE_STACK_COUNT` regex accepts `xl`/`xI`/`xO`/`xS`/`xB` as a trailing
  stack count and nothing covers that branch.
- **No renderer-side join test.** Identity resolution is tested on synthetic
  input; nothing feeds it a *recorded* detector output plus *recorded* OCR lines
  and checks the final displayed rows. This is the end-to-end coverage the
  playground had and the fork's two-package split gave up. Both halves are plain
  JSON, so it needs no pixels and no OCR bridge — just the recordings.
- **Nothing tests `ocrExpeditionPanel` itself.** It needs Windows + the
  PowerShell bridge, so it belongs in a separate opt-in suite, graded against the
  `rewardText` already sitting in every fixture.

## §7. Known defects

- **`Basic_test_1`'s single-row crop detects zero rows.** Reproducible, graded,
  and pinned in the baseline at 0 so it can only improve. It also costs the first
  row of `rows_cropped_2rows`, which is the same capture. Their cells drop out of
  both accuracy denominators. Item 1's debug view would likely explain this in
  seconds; without it, `detectRowBands` is where to start.

- **The accuracy ratchet stores numerators only.** `baseline.json` records
  `tierCorrect` / `cageCorrect` but not `tierGraded` / `cageGraded`
  (`panel-detection.test.ts`'s `Baseline` type `Omit`s them), so a fixture edit
  that adds graded cells can mask a detector regression: add N easy ones while
  losing N−1 on cells already graded, and `toBeGreaterThanOrEqual` still passes.
  This is not hypothetical — the 2026-09-17 run added `tier` to 5 previously
  undictated cells, taking `tierGraded` 20→25 in one fixture, so that commit's
  tier gain genuinely mixes new dictation with detector improvement and the
  ratchet cannot separate them. Recording the denominators and comparing ratios
  would close it, and is a few lines.

- **The two `oath` tier misses.** `Basic_test_1`'s oath cell has a real blue
  frame drawn *inside* a gilded cage, and the blue peak in the classification
  window reads 0.17 against a `ringFloor` of 0.4, so it reports `none`. It is the
  only cell in the set with a blue frame nested inside a cage, so it may be the
  cage crowding the window rather than the floor being wrong. Explain it before
  touching `ringFloor`.

