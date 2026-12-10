# Harvest from external/: what to take

What the five MIT clones in `external/` offer the Expedition refactor, ranked. Companion to
[REVIEW.md](REVIEW.md): "opt N" and "T N" refer to its refactor options and numbered tests.
Abbreviations as there: PA PoeAncientsPriceHelper, RS RuneshapePriceChecker, RH RuneHelper,
EA exile-appraiser, P2P poe2pricer.

Sources: four read-only subagents, 2026-12-10, starting from `notes/prior-art/`. Nothing in
the clones was built or run. Image counts and contents come from samples (6-8 images per
tool), not from viewing every file. **Nothing has been copied yet; the owner picks.**

## Why this matters

Our biggest gap is test material: 4 fixture sets. Every refactor in REVIEW needs proof that
the price check behaves the same, and gilding (the known weak spot) has almost no labelled
cases. Screenshots with written-down answers are therefore worth most, then the test
machinery to replay them, then data, then code.

## A. Screenshots with ground truth

| # | Item | Path in clone | Gives us | Serves | Effort |
|---|---|---|---|---|---|
| A1 | RS `6 Raw.png`, 1440p crop (663x715), 7 rows, **two gilded runes in one row** (cells 2 and 6) | RS `tests/fixtures/runeicons/2560x1440/6 Raw.png`; truth in `tests/src/OCR/RuneTwoGildedRowFixtureTests.cs`, `tests/src/Runes/RuneCombinationFixtureTests.cs` | The case no fixture of ours has. Truth: row text, gilded rune ids per row, bevel y positions (decoys at y=700, 713) | T18, T4, opt 9 | S: convert to BMP, move C# arrays into our JSON |
| A2 | RS `1 Raw.png`, **1080p** crop (497x536), 4 rows of 9/6/5/4 icons, two gilded in the 9-icon row, top row clipped | RS `tests/fixtures/runeicons/1920x1080/`; truth in `Rune1080pFixtureTests.cs` | Our only second resolution (cells ~34 px); a clipped row | T18, opt 9 | S |
| A3 | RH 28 English panel crops at 1280/1920/2560/3840 width (7/9/8/4), each with `truth` and `golden` text | RH `tests/data/en/{panels,truth,golden}/<width>/testNN.*` | Text truth (`qty=… name="…"` per row) at four sizes; images to check opt 9's premise (rune count and order match the recipe; looked right on the rows sampled) | T17, opt 2, opt 3, opt 9 | M: convert, add our own rune/gilding truth by eye |
| A4 | EA 6 Expedition crops (591-783 px wide; 4 en-US, 2 zh-Hant) with `*.ocr.json` | EA `poe2/test/runeshape/fixtures/ocr/runeshape-*.{png,webp,ocr.json}` | Recorded Windows OCR output (lines + word boxes) per image: a ready replay corpus. One gilded cell per row. `skills-01` has EA's red selection box baked in | T17, opt 2 | S |
| A5 | RS `2`-`5 Raw.png`, 1440p crops (4 and 5 are byte-identical) | RS `tests/fixtures/runeicons/2560x1440/` | Narrow 2-icon rows, a long panel, blue frames next to gilded cages (decoys). Truth only partial (`RuneNarrowRowFixtureTests.cs`) | T18, T4 | S-M: dictate missing truth by eye |

**Still missing after all five tools:** a hovered row, HDR, and a real 4K capture (RH's
3840 files are crops; its "4K" test cases are scaled). Those must come from our own
captures (REVIEW decision 2).

## B. Test machinery

| # | Item | Path | Gives us | Serves | Effort |
|---|---|---|---|---|---|
| B1 | RS OCR parse table (raw → qty, name; I, l and \| read as 1) | RS `tests/parsing-tests.json` (3.7 KB) | Data-driven corpus for the "lx"/IX class, run through `parseLine` and `normalizeComboRowText` | T5, T6, opt 3 | S |
| B2 | PA real misread strings (`"1 1 adaptive alloy"`, …) | PA `OcrScannerTests.cs:48-55`, `RussianOcrRegressionTests.cs` | More rows for the B1 corpus | T5, T6 | S |
| B3 | EA snapshot format and regen script | EA `scripts/ocr-fixture.mjs` | Schema: `srcW`, `srcH`, `scale`, `lang`, `lines[].words[]`, plus a `locate` (x1) pass. We would write snapshots with our own OCR bridge, not EA's `sharp` path | T17, opt 2 | S-M |
| B4 | RH golden scoring: phantom / missed / exact-text / exact-qty counts, `--bless` to re-record | RH `tests/support/OcrScoring.h`, `tests/ocr/ocr_golden.cpp` | The scoring and floors for T17's replay | T17, opt 2 | M: TS port |
| B5 | RH perturbed scenes: dim (x0.7), darker (-35), scale to 4K, loose crop on dark/bright/noisy surround, fixed seed | RH `tests/ocr/ocr_rune_tiles.cpp`, `ocr_robustness.cpp`, `tests/support/TestScenes.h` | Turns each fixture into several; ~60 lines on `{data, rows, cols}` | T18, T16, opt 8 | M |
| B6 | EA fake clock and pure scan helpers (`frameDiff`, `isChanged`, `idleGapMs`, …), 44 + 11 cases | EA `main/src/ocr/panel-scan.ts`, `main/test/runeshape-scan.test.ts`, `ocr-strategy.test.ts` | The pattern for T14/T15 | T14, T15, opt 6 | M: entangled with EA's panel locator; take the pattern |
| B7 | RS latch tests (hovered row, settling window) and a synthetic dull-gold-border decoy | RS `tests/src/Runes/RuneLatchTests.cs`, `tests/src/OCR/RuneIconFingerprinterTests.cs:135-175` | Executable spec for C2/C3 and decoys without images. Caveat: the latch test checks a copy of the worker's logic | T18, T16 | M: after C2/C3 exist in TS |
| B8 | EA recorded poe.ninja responses | EA `core/test/recordings/ninja/poe2/exchange_{Expedition,Runes}.json` | Offline input for price-index tests | T2 | S |

## C. Data

| # | Item | Path | Gives us | Serves | Effort |
|---|---|---|---|---|---|
| C1 | RH `combinations.json`: 322 recipes, ordered runes, count, 9 languages, `complete` + `generated` fields | RH `RuneHelper/resources/combinations.json` | Diff against our table (T3); the staleness flag is worth copying | T3, opt 9 | S |
| C2 | EA recipe names en + zh with GGPK version and sha256 | EA `data/poe2/runeshape/recipes.json` | Independent name cross-check | T3 | S |
| C3 | RS rune catalogue (display name, effect, rare flag) | RS `ocr/rune-catalog.json` | Cross-check for ratings integrity | T8 | S |
| C4 | RH `scrape_poe2db.py` | RH `tools/scrape_poe2db.py` | Its docstring documents poe2db's page structure; compare with our scraper from PR #49 | ROADMAP §6 | S: read only |

## D. Code to port (each waits on a REVIEW decision)

| # | Item | Path | Gives us | Serves | Effort |
|---|---|---|---|---|---|
| D1 | RH `RuneTileLocator`: tiles from the recipe's rune count; rejects non-square pitch or busy seams | RH `RuneHelper/ocr/RuneTileLocator.{h,cpp}` | The algorithm for name-first runes | opt 9, opt 8 | M-L: C++/OpenCV port |
| D2 | EA resident OCR process: JSON lines, request ids, 8 s timeout + restart, language-pack cache | EA `main/src/ocr/WinOcr.ts`, `win-ocr.ps1` | REVIEW decision 3, already in TS | opt 5, opt 4 | M + in-game timing check |
| D3 | EA change gate: 64 px grey thumbnail, mean ≥2 or ratio ≥0.004, back-off | EA `panel-scan.ts` | One side of REVIEW decision 4 | opt 6 | M; thresholds tuned on EA's panel |
| D4 | EA matcher: digits must match, ties refused, similarity 0.85 | EA `poe2/src/runeshape/match-core.ts` | The rules opt 3 wants | opt 3, T2 | S-M |
| D5 | Gilding thresholds: P2P hue 12-28, sat ≥125, ring share ≥0.14, ±12 px slide; RS gilded ≥0.15, ambiguous 0.09-0.15 | P2P `Tuning.cs:783-828`, `Runes/RuneBook.cs`; RS classifier | Hypotheses to measure on A1/A2/A5, not to adopt | opt 8, opt 9 | M |
| D6 | Row stability: PA `MergeReads` (one test), P2P `RowPicture` | PA `ScanEngine.cs:872`; P2P `RowPicture.cs` | Ideas for C1 | opt 7 | M |

## Not taking

- Rune sprites and item icons (RH, RS, P2P): game art, and we ship no sprites by design.
- P2P's 1,280 images: all icons, UI templates or README shots; no fixtures. Its one panel
  image (`data/guide/remnant-runes.png`) has the overlay drawn over it.
- RH's per-language panels: same icon strips, no new cases.
- RH `assets/screenshot.jpg`, EA's stash and desecration screenshots: full screens, off-topic,
  some personal-data risk.
- Locale and translation tables: not our audience.

## Licences and notices

Each import keeps its tool's notice, recorded next to it.

| Tool | Notice | Note |
|---|---|---|
| RH | MIT, Copyright (c) 2026 Danila Chernykh | |
| RS | MIT, "Copyright (c) 2020 Alexander Drozdov" | Looks copied from another project's template (repo is 2026, by guybnd); keep it as written |
| EA | MIT, Copyright (c) 2026 Hsiung-Shao | Has `NOTICE.md` and `LICENSES/`; its docs say RS and PA have no licence and were not read |
| P2P | MIT, Copyright (c) 2026 saxe78 | Covers original code only, not game art; parts are from poe2-ritual-checker (MIT, Dev-Jahn) |
| PA | MIT, Steve Jungman, on the owner's word | Upstream has no licence; the untracked `LICENSE` in the clone was created locally on 2026-12-10 |

Game art in any screenshot is GGG's, which no MIT notice clears. That is the same position
as our own committed fixtures.

## Personal data

Sampled images showed no character or account names, chat or paths. Before any import every
image is viewed in full; doubtful ones go to the owner.

## Agent files seen in the clones (data, not followed)

- EA: `CLAUDE.md` and `.claude/skills/` (issue-fix routine, verify flow), `.claude/launch.json`.
- RS: `.github/copilot-instructions.md`, `.github/skills/event-horizon/SKILL.md`, `.mcp.json`
  (a local MCP server, `alwaysLoad`), `.flux/` tickets and a transcript (not read).
- RH, PA, P2P: none.

## Corrections to earlier notes

- REVIEW overstates PA's tests: one `MergeReads` test, no fixtures or snapshots.
- REVIEW's "~25" fake-clock cases in EA are 44 + 11.
- RH's prior-art note: "1280 to 3840" describes crop widths, not screen sizes.

## Done (2026-12-10, branch `feat/harvest-import`)

| Item | Status | Result |
|---|---|---|
| A1, A2, A5 (RS captures) | Done | 6 PNGs imported byte-identical, truth in `main/specs/fixtures/ground-truth/external/runeshape-price-checker/`. Gilding truth only where RS's tests state it (1080p-1, 1440p-2, 1440p-6); 1440p-1/-3/-4 have none |
| A3 (RH panels) | Done | 28 English PNGs; truth derived from the recipe table by `tools/truth-from-recipes.ts` (text is RH's, cells are not dictated) |
| A4 (EA crops) | Done | 4 English PNGs, one per tab; the 2 zh-Hant ones are left out (English only). Row text read from the image |
| B1, B2 (parse tables) | Done | `renderer/specs/fixtures/expedition/parse-corpus.json`, run by `parse-corpus.test.ts` |
| B3 (snapshots) | Done | 49 snapshots under `main/specs/fixtures/ocr/` from our own bridge, via `main/scripts/record-ocr-snapshots.mjs`. Recorded with en-GB Windows OCR, build 26300.9974 (the DevVM has no en-US pack). The bridge's raw-BEL JSON failure on `runeshape-runes-en-03.png` is fixed separately (`fix/ocr-control-chars`); the recorder escapes it meanwhile |
| B4 (scoring) | Done | `renderer/specs/expedition-check/ocr-replay.test.ts`, baseline `ocr-baseline.json` (scores, not answers). Over 49 fixtures: **313/351 truth rows matched, exact qty 311, missed 38, phantoms 46, truth unparsable 0** |
| C1 (RH recipes) | Done | Identical to ours (below) |
| C2 (EA names) | Done | All 29 EA names are in our table |
| B5-B8, C3, C4, D1-D6 | Not done | B5 to B8 are left for a later plan; every D item waits on REVIEW's decisions; C3 and C4 were not part of this plan |

### C1 and C2: recipe table cross-check

One-off script (not committed), 2026-12-10, our `rune-combinations.json` against RH
`RuneHelper/resources/combinations.json` (generated 2026-09-24) and EA
`data/poe2/runeshape/recipes.json`.

- **RH:** both tables have 322 entries and 260 distinct names. No name is in only one. For every
  name the set of (quantity, rune list in order) is the same, and RH's `level` equals the lower
  bound of our `tier` ("Lv30-74" is 30) for all 322. So the table has no scraping error that RH
  does not share. RH's source is poe2db as well, so this is not independent evidence about poe2db.
- **EA:** its file holds 29 names and no rune lists (names only). All 29 are in our table.
  The other 231 of our 260 names are not in EA, which is expected: EA's file is a short name list from the game data (GGPK 4.5.5.2, as its `recipes.json` states).
- **Not settled:** whether poe2db itself is right, and whether Stone/Storm mis-resolves (REVIEW
  "Not verified" still stands for that).

### Re-derived "1x" truth rows (after PR #53)

PR #53 stored single items as quantity 1, so `truth-from-recipes.ts` can now look up the "1x"
rows it could not before. Rows in the RH and EA truth files without recipe cells: 51 before, 18
after. The 18 left are skills that exist at two levels (`ambiguous`) and
`Skill Level 20: Detonate Living` (name form the tool does not parse); those keep their
by-eye cells. Rune-suite totals did not move (rows 274/351, cell counts 199/351, tier 85/87,
cage 135/144), so the by-eye icon counts agreed with the recipes. The same change broke the
tool's counted-name lookup ("5x Random Currency", quantity 1 in the table), fixed in the tool.
