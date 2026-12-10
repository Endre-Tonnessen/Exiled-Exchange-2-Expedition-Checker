# Expedition findings log

Every bug, risk and improvement found while harvesting `external/` and importing its
fixtures (started 2026-12-10, owner's request). Input for the redesign the owner expects
(capture: whole screen or region, calibration, row finding). One line each; evidence first.
Status: **open**, **fixing** (branch named), **fixed** (commit), **parked**.

Kinds: **bug** (our code is wrong), **risk** (could bite), **gap** (missing test or data),
**design** (what other tools do better), **doc** (a doc says something false).

## Bugs

| # | Finding | Evidence | Status |
|---|---|---|---|
| B1 | Rune identity can't match any "1x" reward: the scraper stores single items as quantity 0 (`renderer/scripts/update-rune-combinations.mjs:163` defaults to 0 when poe2db shows no `xN`), so `lookupCombination` finds no quantity-1 recipe and keeps an ambiguous pool | All 29 "1x" rows in RH's panels: icon count equals the quantity-0 recipe's rune count | fixed (PR #53) |
| B2 | The rune tests hung forever with OpenCV's official `opencv.js`: the loader `Promise.resolve`d a Module whose own `then` returns itself | 6+ CPU-minutes, no result; ready in ~130 ms via `onRuntimeInitialized` | fixed (85dec3fd for the tests; vendored in PR #54) |
| B3 | "Skill: X" rows are ambiguous between the level-0 and level-20 recipes of the same skill | 13 RH rows; the text carries no level. After Task 8, 17 such rows (RH test04 at 2 widths, EA gems) still lack a recipe cell | partly fixed (Tasks 4-5): `resolveRecipe` reports these as `ambiguous`/`level` instead of guessing, and resolves them given the cell count (`countHint` 3 or 6 for Rain of Blades); the widget uses it now (`lookupCombination` is gone). Still open: a wrong cell count still picks the wrong level, and the 17 rows with no count stay ambiguous (shown without runes) |
| B4 | The OCR bridge's JSON can hold raw C0 control characters (a BEL, 0x07, inside a line): PS 5.1 `ConvertTo-Json` leaves them unescaped, so the bare `JSON.parse` at `main/src/vision/WindowsOcr.ts:116` throws and the whole price check fails for that capture | Reproduced on `runeshape-runes-en-03.png` (1 of 49); Task 6 report, session 2 diagnosis | fixed (PR #56: new `ocr-json.ts` + unit test) |
| B5 | The price path (`parseLine`) and the rune path (`normalizeComboRowText`) parse the same OCR line differently: 14 known disagreements (4 price, 12 rune), pinned in `KNOWN_DISAGREEMENTS`. Rune path: `3 x Divine Orb` (space before the x) loses its quantity (`rune-identity.ts` ~L82, start-anchored `^\s*(\d+)x\s+`); leading junk before an `Nx` marker or a bare digit/look-alike (`e l8 n 1x ...`, `I Chaos Orb`, `1 Exalted Orb`) stays glued to the name and loses the quantity | Task 5 findings 1-2; high on the behaviour, medium on real-world frequency (currency rows rarely reach the rune lookup) | rune side partly fixed (Task 4): `3 x Divine Orb` now reads quantity 3, and a lone `l`/`I`/`\|` before the x reads 1; both left KNOWN_DISAGREEMENTS or never were in it. `'x` is deliberately NOT read as 1: RH 1280 test01 `'x Regal Orb` is really the 3x recipe, and reading 1 gave textWrong 1. Still open: leading junk before an `Nx` marker, bare `1 `/`I ` prefixes without an x, and the whole price side (`parseLine`) |
| B6 | `parseLine("0RB OF ALCHEMY")` returns name "alchemy", qty 1: LEADING_NOISE eats a digit-led first word that is really part of the name | Task 5 finding 3; medium (price-match's digit-fold fallback not run on it) | open |
| B7 | `parseLine("5Exalted Orb")`: a quantity glued to the name gives qty 1 (wrong price total) and keeps the "5" in the name | Task 5 finding 4; high on the output, real frequency unknown | open |
| B8 | The OpenCV loader (`wasm-bindings`) `await`ed the official `opencv.js` thenable, which never settles | opencv plan findings | fixed (PR #58) |
| B9 | Init loaded Tesseract first, so a missing Tesseract/OpenCV file also broke the CV load | opencv plan findings | fixed (PR #58) (Heist gem OCR and Tesseract removed main-side) |
| B10 | Upstream `link-worker` `_changeLangPromise` rethrows its failure on every later call | opencv plan findings | fixed (PR #58) (`changeLanguage` removed) |
| B11 | `truth-from-recipes.ts` doesn't parse `Skill Level N: Name` rows although the table has e.g. Detonate Living at level 20, resolvable via `level` | Task 8 finding 1; high | open |
| B12 | RS truth rows 1440p-2 and 1440p-3 still carry two ambiguous "1x" rows with no runeId; the cause may have been B1, outside Task 8's RH/EA scope | Task 8 finding 3; medium | open: re-derive |

## Risks

| # | Finding | Evidence | Status |
|---|---|---|---|
| R1 | Rune tracking may silently not work in an installed app: it needs `opencv.js` in `apt-data/cv-ocr`, which only a manual cv-ocr.zip download provides | No download code exists; ran the app in the DevVM, nothing appeared | fixed (PR #58) (app loads the vendored 4.12.0, `apt-data` gone); packaged first load unverified, see R7 |
| R2 | A hovered row gets a gold wash that can fake a gilded frame | RS notes (RUNE-4); no capture of ours or theirs shows it | open: needs an own capture |
| R3 | The rune suite's "rows" score counts extra detected rows as hits, so it overstates accuracy. It also pairs detected and truth rows **by index** (truth stores no row positions), so one missed row shifts the grading of every later row | RH 1280/test03, test05 and 2560/test02, test04 each report 7/6; `grade()` in `panel-detection.test.ts` | fixed (Task 1, 270/351 + 4 phantom, was 274): `rowsFound` caps at truth, phantoms printed. The rune suite still pairs rows by index; the rune replay (Tasks 2-3) pairs by vertical position, so use its numbers for naming and gilding |
| R28 | Rune identity is vision-first: `lookupCombination` keeps only recipes with the vision's cell count, and a text row without a detected strip gets no runes. Since cell counts are right on 199/351 rows, names the text alone would fix are lost or, for L0/L20 skill pairs, swapped | `rune-identity.ts:146`, `WidgetExpedition.vue:713-723` | fixed (Tasks 4-5): the text picks the recipe, the strip only supplies cell count and gilding. Replay `runesRight` 182 -> 294 of 296 gradable rows (redefined, counts every gradable row); like-for-like among rows with a strip 182 -> 195; textWrong 0/289 |
| R29 | "(Level N)" gem recipes keep the level in the name with `level: 0`, and `isFewCharsAway` treats differing digits as a typo, so "Uncut Skill Gem (Level 19)" matches its level 10-20 neighbours | text-only measurement 2026-12-10 (7-8 rows) | fixed in `resolveRecipe` (Task 4): levels compared as `normalizeComboRowText(c.name).level ?? c.level`, and the fuzzy step refuses names whose digits differ. Replay textUnique 273 -> 292 of 313 matched (together with the B5 quantity fixes), textWrong 0/289 |
| R4 | 43 hand-counted cell rows in the RH fixtures can't be regenerated: re-running the truth tool empties them | Task 3 report. Task 8 re-derived the "1x" rows from the recipe table (rows without recipe cells 51 -> 18, 65e33bd7); the 18 left are Skill ambiguity (B3, B11) | open (narrowed to those 18) |
| R5 | `main/electron-builder.yml` didn't pack `main/vendor/`, so production wiring of the vendored OpenCV would ship without it and without the Apache-2.0 LICENSE | vendor-opencv side agent | fixed (PR #58) (`extraResources` in `electron-builder.fork.yml`, 3d468e7b) |
| R6 | An OpenCV load failure was invisible: zero rune rows and no message, like a miscalibrated region (diagnostic printed only with `logKeys`; the Node message holds install paths) | opencv-review I2; the app has no log file and the worker can't log | fixed (PR #58) (960005bd: one `error` line per session, first line only) |
| R7 | The packaged app hasn't loaded OpenCV from `resources/opencv` in Electron (the load is lazy, on first rune detection). A `--dir` build from a real `node_modules` ran 12 s without a dialog, with `opencv.js` and LICENSE in `resources/opencv`; a Node-worker smoke test loaded the bundle in 160 ms and remembered a failed load | opencv-review I1, ledger | open: in-game check by the owner; compare the first press with runes on and off, since the load now runs in parallel with that press's OCR |
| R8 | A packaged build from a git worktree whose `node_modules` is a junction misses dependencies (electron-builder marks them "extraneous"; `node-gyp-build` absent, startup dialog) | opencv report finding 1; confirmed an artefact (245 packages in the asar with a real `node_modules`) | open: build from a real `node_modules`; worktrees also need `npm run make-index-files` in `renderer` |
| R9 | CI runs only `specs/quest-tracker` of the renderer suite (`.github/workflows/ci.yml:57-64`), so `parse-corpus.test.ts` and `ocr-replay.test.ts` aren't enforced on the release PR; the workflow comment cites the `augment.test.ts` failure, which is fixed | Harvest final review I1 | fixed: owner OK 2026-12-10, `ci.yml` runs the full renderer suite |
| R10 | All price data comes via `api.exiledexchange2.dev` (upstream's mirror; `Prices.ts`, `proxy.ts`) with no fallback if upstream retires it | external-resources agent; high | open |
| R11 | `renderer/public/data/quest-tracker/*.json` has `game_version` 4.5.3, probably not a PoE2 client version, so the DESIGN.md section 13 version check may never trigger | external-resources agent; low | open |
| R12 | CLAUDE.md says poe2db data is free to reuse; `notes/prior-art/README.md` says MrW's poe2db data is CC BY-NC-SA | external-resources agent; medium | open: the owner's decision covers it unless a note says otherwise |
| R13 | The OCR snapshots were recorded under the en-GB engine (the VM profile has only en-GB), not en-US; replay scores may shift on en-US | Tasks 6-7; likely minor | open (an en-US re-record needs a DevVM repo change) |
| R14 | A BEL in the middle of an OCR line stays in the line text after the B4 fix (harmless to parsing); the `.ps1` bridge could escape control characters itself | BEL-fix review; medium / low | open |
| R15 | Raw quantity misreads (`IX`, `lx`, `IOX` for `1x`/`10x`) are frequent in OCR output, so replay and price check depend on `normalizeQuantityPrefix` | Task 6 report | open (by design; keep covered) |
| R16 | `ocr-replay.test.ts:46-52` copies the trim, repair and filter steps of `WindowsOcr.ts:121-136` and can drift if production's order changes. It scores parsing only (exact `normalize(name)` match), so 313/351 is a lower bound on rows priced in play | Final review M4, M5 | open: add a pointer comment in `WindowsOcr.ts` when next touched (the README now says "lower bound") |
| R17 | `truth-from-recipes.ts`: the "some entry has quantity > 0" rule is always true since PR #53, so a count the table lacks for a name now throws instead of being ignored | Task 8 finding 2; medium; fine today | open: note in the tool header; revisit if such a name appears |
| R18 | A timeout is memoised like any OpenCV load failure: a slow first load (11 MB parse, AV scan) disables runes until restart; the real-Promise (APT) branch of `opencv-loader.ts:40-43` has no timeout | opencv-review M5-M6; low (30 s is generous; only the vendored file is loaded) | open |
| R19 | The renderer item-search (Heist gem) hotkey setting still exists and now does nothing; upstream's Heist-only helpers in `main/src/vision/utils.ts` and the unused `language` parameter of `Shortcuts.updateActions` stay (upstream dead code kept on purpose) | opencv report findings 3, 4, 6; review M9 | parked |
| R20 | New text files get LF to CRLF warnings: no `.gitattributes` text rule. Measured harmless for tests (JSON parsers; images are binary); it shows only in hashes of text files (the bridge hash is now LF-normalised) | Tasks 6, 8, final review M2, M10 | open (low) |
| R21 | `main/scripts` is covered by neither `tsc` nor ESLint (`eslint src`); the renderer lint skips `specs` too | Tasks 5-6 reports | open (low) |
| R22 | `powershell.exe` was spawned by bare name (`WindowsOcr.ts`, the recorder): Windows looks in the current directory and earlier PATH entries first, so a planted `powershell.exe` would run on every price check. Same-user persistence, not escalation; predates the fork | security review 2026-12-10 (L1) | fixed (full System32 path, branch `fix/security-review-followups`) |
| R23 | Shipped `resources/opencv/opencv.js` (run with full Node rights in the worker) and the unpacked `.ps1` sit in user-writable folders (per-user install; portable unpacks to `%TEMP%`). No worse than the `.exe` and `app.asar`, and better than the old `apt-data` | security review (L2) | open (low); optional: check opencv.js SHA-256 at load |
| R24 | Test-only PNG decoder (`main/specs/support/png.ts`) has no size caps: `inflateSync` without `maxOutputLength`, buffer sized from IHDR. A hostile fixture could exhaust memory in a test run (no memory corruption) | security review (L3) | open (low); cap width/height and pass `maxOutputLength` |
| R25 | The packaged `app.asar` carries ~250 dev packages (eslint and friends, ~59 MB) because `main/package-lock.json` lacks `"dev": true` flags, so electron-builder packs them as production. Never loaded (main.js/vision.js are bundled), but dead code in every install; predates the fork | security review (I3) | open → ROADMAP §19 |
| R26 | OCR snapshots record `windowsBuild` and `engineLanguage` ("English (United Kingdom)"): a mild machine fingerprint in a public repo | security review (I5) | open (owner's call) |
| R27 | The renderer can still send the Heist `heist-gems` OCR action; main now ignores it since Heist was removed (#58). Functional only | security review (I6) | parked (renderer left untouched on purpose) |
| R30 | `normalize` (`parsing.ts`) turns an apostrophe into a space, so index keys read "gemcutter s prism", not "gemcutters prism". Consistent on both sides, so it works; a future shared normaliser (option 3) must keep it or reindex, and keys built by hand must match it | Task 8 finding 1 (pinned in `price-match-boundaries.test.ts`); high | open (price side) |
| R31 | The price-match prefix stage flags any lookup of 10+ characters that is a prefix of a key as `exact: true`, shortest key wins, so a truncated OCR read of a long name gets a confident price for a shorter item sharing the prefix (`farrul s rune` -> the Grace rune, not the Hunt) | Task 8 finding 2 (pinned by "picks the shortest key"); high that it behaves so, medium that it happens in play | open (price side, design as ported) |
| R32 | The panel locator misses the right edge on a busy surround (24 px blocks of 10-230 plus grain): 3 of 5 loose captures found 1/3, 2/5, 1/5 rows. Dark and bright pads pass 10/10. Only the phantom bound is pinned for the busy case, and the plausibility guard's constant (range <= 100) was set from synthetic noise only | Task 7; `fixtures/README.md` "Panel locator" | open: no real loose capture yet (see "Not verified" in the release PR) |
| R33 | Reference-height scaling to 1440 is shipped but off (`referenceHeight` is never set): turned on it cut rows found 270 -> 195, because the detector's constants are pixel-sized and resampling changes the 4 px row border. Ultrawide and odd resolutions stay unhelped | Task 7, measured with `EE2_SCALE_TEST=1` | open: make the constants scale-relative first (ROADMAP §18) |
| R34 | Slot gilding thresholds (gilded >= 0.10, plain <= 0.03) were fit and scored on the same 135 slots (own, RS); the RH and EA groups have no gilding truth, so false positives there are unmeasured. Four of 32 gilded slots (RS 1080p-1, thin cage) fall below 0.10 | Task 6 | open (needs gilding truth, G2) |
| R35 | Cutting a count-mismatched strip into the recipe's N slots has no real-data check: the 15 mismatched rows in the corpus hold no gradable gilded slot, so the 0.08 pitch tolerance is only checked against "no shifted slots" (0/15), not against right answers | Task 6 | open |
| R36 | The 0.25-text-height cap on the nearest-band-above join rests on 4 rows (without it a row could take a strip belonging to another) | Task 5 | open (thin sample) |
| R37 | Own and EA fixtures carry no `screenHeight` in the ground truth, so the scaling test runs them unscaled | Task 7, ruling B | open: owner to supply |
| R38 | `electron-builder.yml` (upstream's) has no `extraResources`, so `npm run package` with it ships no OpenCV. The fork's `electron-builder.fork.yml` has it and is the one guarded by `packaging-config.test.ts` | Task 8 finding 3; high | open (fork config only is guarded) |

## Gaps (cases no fixture covers)

| # | Finding | Status |
|---|---|---|
| G1 | Hovered row, HDR, a real 4K capture: in none of the five tools | open: own captures |
| G2 | Gilding truth exists only for RS captures (1080p-1, 1440p-2, 1440p-6) and our 11; the RH, EA and other RS captures have none | open: owner offered to look at images |
| G3 | `initCv` and the `detectExpeditionRunes` diagnostic branch in `link-worker.ts` have no vitest coverage (the rune tests mock `wasm-bindings`); a reviewer smoke test in a Node worker covered them once. A permanent test needs a `createWorkerBody(engines)` export without `Comlink.expose` | open (opencv-review M8) |
| G4 | Task 5-6 test hygiene, grouped: a null `parseLine` counts as a rune disagreement (latent; no corpus entry hits it); the PA rune-path rows are weak evidence (PA's already-normalised input); `record-ocr-snapshots.mjs` leaves a partial snapshot set when one image fails (it exits 1) and reports `"undefined"` for a missing `engineLanguage` | open (Minors, deferred) |
| G5 | Task 7 test hygiene, grouped: a `truthUnparsed` rise isn't gated (a `parseLine` regression also lowers `matched`); update mode overwrites a lower score without printing it; one `it` covers all 49 fixtures. The silent skipped-fixture hole is closed (`missingFloors`, 307f05d2) | open (Minors, deferred) |
| G6 | Replay weak spots not inspected: RH 1280 px captures score worst (test01 5/11, test02 4/11, test03 2/6; phantoms equal misses, so misread names, maybe low-resolution OCR rather than a parser bug); `runeshape-gems-en-06` has 4 phantoms on 5/5 matched, probably non-reward text parsed as rows | open (low confidence in either cause) |
| G7 | Rune-replay and refactor test hygiene, grouped (Tasks 2-7 minors): a text line with empty `words` maps to `{y:0,h:0}`; a missing vision snapshot is caught only by the `truthRows` floor; brittle count asserts in `rune-identity.test.ts` (322, > 200); the digit guard in `resolveRecipe` refuses `0rb`-style OCR digit/letter confusions (a recall cost, chosen over a wrong name); `GOLD_BINS` and `GOLD_PROFILE_BINS` are duplicated across `main` and `renderer` (a length check catches drift); the profile's interior-slot neighbour bleed is covered only by the corpus; no widget-wiring test that `trackRunes` off skips the join (only the helper is tested); the Task 6 cost script was a throwaway | open (Minors, deferred) |

## Design lessons from the other tools

| # | Finding | Evidence |
|---|---|---|
| D1 | Our detector does poorly on other players' captures: RS rows 28/40, cell counts 17/40; RH rows 219/256, cells 159/256; EA rows 10/36, cells 6/36 (uniques tab 0/11). Our own 11 fixtures: 17/19 | Tasks 2-4, rune suite |
| D2 | Panel layout varies: text level with the icons (RS 2 Raw) or icons as a band above the text (RH 2560, EA). The 2560 panels score worst | Tasks 2-3 |
| D3 | Rows with 6+ icons wrap into two bands: icons above, text below with no icons. Recorded as one row each; **assumed, not verified in game** | EA runes-03 (Thrud's Might), currency-05 |
| D4 | Two gilded runes in one row is common, not rare (RS 6 Raw: cells 1 and 5 on most rows; 4 Raw similar) | RS captures |
| D5 | A gilded cell is wider than a plain one (gold frame plus three tabs); RS sizes cells by a bevel line and rejects decoy lines (row bar edge, capture edge) because a real bevel breaks at the gaps between cells | RS tests |
| D6 | The 1080p capture gets 0/4 cell counts right; cells are ~34 px there | RS 1080p-1 |
| D7 | EA locates the panel on the full screen when the user's box misses, and skips unchanged frames with a 64 px thumbnail diff | HARVEST D2/D3 |
| D8 | Name-first runes (REVIEW option 9) holds on every row checked: the image's rune count equals the recipe's. Task 8 re-derived the "1x" truth cells from the recipe table without changing any row that already had runeIds; suite totals stayed put (cells 199/351; rows then 274, now 270 + 4 phantom since Task 1) | RH and EA spot checks, Task 4 review, Task 8 review |
| D9 | Our recipe table equals RH's exactly (322 entries, 260 names, same quantities and rune order; RH's `level` is the lower bound of our `tier`); EA's 29 names are all in ours. Not independent evidence: both come from poe2db | Task 8 |
| D11 | Text alone fixes the rune list for 326/351 truth rows and 273/313 OCR-read rows (now 292/313 after Task 4), with 0 wrong. The rest: L0/L20 skill pairs (16), misread "lx"/"'x" quantities (16), "(Level N)" gems (7), 1 no-match | throwaway spec over the 49 snapshots, 2026-12-10 |
| D12 | Capture areas elsewhere: PA user box (px), RS per-resolution table, RH user box + panel found inside it, EA window fractions or full-window locate, P2P template match after scaling to 1440 px height. The game scales UI by height and the panel is left-anchored, so ultrawide should behave like its height (inferred; no ultrawide capture). Icons sit above the text on 5-6 icon rows, beside it on 2-4 (RS `RuneIconFingerprinter.cs:17-19`) | read-only pass over `external/`, 2026-12-10 |
| D10 | OCR golden replay over 49 snapshots: 313 of 351 truth rows matched, 311 with exact quantity, 38 missed, 46 phantom, 0 unparsed truth | Task 7, final review |

## Docs that are wrong

| # | Finding | Status |
|---|---|---|
| W1 | CLAUDE.md, DEVELOPING.md: "the app downloads OpenCV on its first run" - it doesn't | fixed (PR #54) |
| W2 | REVIEW overstates PA's tests (one `MergeReads` test) and undercounts EA's fake-clock cases (44 + 11, not ~25) | noted in HARVEST |
| W3 | `WindowsOcr.ts` comments (~L47-55, 101) and CLAUDE.md ("see `HeistGemFinder.ts`") refer to Heist/Tesseract code that no longer exists | fixed (PR #58) (comment-only edits, 960005bd) |
| W4 | DEVELOPING.md and README still pointed to `docs/ocr-guide.md` for the manual cv-ocr step; the guide's APT v3.20.10007 zip (2023) may vanish | fixed (PR #58) (manual step gone; the `docs/` edit is recorded in LOCAL_DIVERGENCE row 14) |
| W5 | CLAUDE.md and `docs/ocr-guide.md` give the wrong user-data folder for fork builds (the fork uses its own app-name folder) | fixed (PR #58): CLAUDE.md no longer names an apt-data folder; `docs/ocr-guide.md` has the fork note |
| W6 | The `cv.ts` comment about esbuild is wrong | fixed (PR #58, `main/specs/support/cv.ts` comment corrected) |
| W7 | `LOCAL_DIVERGENCE.md` doesn't record the last merged upstream tag | open (medium) |
| W8 | The Windows OCR language-pack requirement is documented nowhere | open |
| W9 | HARVEST.md: "293 of ours" mixed entries and names (231 names), the PA URL lacked `https://`, "GGPK 4.5.5.2" had no source | fixed (5c1779f7, 7434afa5) |
| W10 | HARVEST.md cites the branch `fix/ocr-control-chars`, which goes stale once merged | fixed (HARVEST.md now cites PR #56) |

## Provenance notes

- Security review 2026-12-10 (opus, branch `feat/expedition-refactor` vs `main`): verdict safe to run, no Critical/High. `main/vendor/opencv/opencv.js` re-verified against a fresh download of the official 4.12.0 docs zip (digest matches GitHub's); all 38 imported PNGs byte-identical to the clones, structurally clean, test-only; no external code, dependency or lockfile change reaches the app; no test or fixture file is packaged.

- PA's `LICENSE` in the clone was created locally on 2026-12-10, not by upstream; MIT rests on the owner's word.
- RS's MIT notice names "2020 Alexander Drozdov", likely a copied template; kept as written.
- EA's docs claim RS and PA have no licence.
- Checked and false: "the README downloads-badge link is wrong" (the remote is the Expedition-Checker repo) and "`@wokwi/bmp-ts` is unused" (`main/specs/support/fixtures.ts` imports it for the BMP fixtures).
