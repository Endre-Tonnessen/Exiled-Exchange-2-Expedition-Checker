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
| B1 | Rune identity can't match any "1x" reward: the scraper stores single items as quantity 0 (`renderer/scripts/update-rune-combinations.mjs:163` defaults to 0 when poe2db shows no `xN`), so `lookupCombination` finds no quantity-1 recipe and keeps an ambiguous pool | All 29 "1x" rows in RH's panels: icon count equals the quantity-0 recipe's rune count | fixing (`fix/rune-quantity-1`) |
| B2 | The rune tests hung forever with OpenCV's official `opencv.js`: the loader `Promise.resolve`d a Module whose own `then` returns itself | 6+ CPU-minutes, no result; ready in ~130 ms via `onRuntimeInitialized` | fixed on this branch (85dec3fd); same fix going to `chore/vendor-opencv` |
| B3 | "Skill: X" rows are ambiguous between the level-0 and level-20 recipes of the same skill | 13 RH rows; the text carries no level | open: check how live rune identity resolves them |

## Risks

| # | Finding | Evidence | Status |
|---|---|---|---|
| R1 | Rune tracking may silently not work in an installed app: it needs `opencv.js` in `apt-data/cv-ocr`, which only a manual cv-ocr.zip download provides | No download code exists; ran the app in the DevVM, nothing appeared | open: wire the app to the vendored copy (owner decision) |
| R2 | A hovered row gets a gold wash that can fake a gilded frame | RS notes (RUNE-4); no capture of ours or theirs shows it | open: needs an own capture |
| R3 | The rune suite's "rows" score counts extra detected rows as hits, so it overstates accuracy | RH 1280/test03 scores 7/6 | open |
| R4 | 43 hand-counted cell rows in the RH fixtures can't be regenerated: re-running the truth tool empties them | Task 3 report | open (moot for "1x" rows once B1 lands) |

## Gaps (cases no fixture covers)

| # | Finding | Status |
|---|---|---|
| G1 | Hovered row, HDR, a real 4K capture: in none of the five tools | open: own captures |
| G2 | Gilding truth exists only for RS captures (1080p-1, 1440p-2, 1440p-6) and our 11; the RH, EA and other RS captures have none | open: owner offered to look at images |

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
| D8 | Name-first runes (REVIEW option 9) holds on every row checked: the image's rune count equals the recipe's | RH and EA spot checks, Task 4 review |

## Docs that are wrong

| # | Finding | Status |
|---|---|---|
| W1 | CLAUDE.md, DEVELOPING.md: "the app downloads OpenCV on its first run" - it doesn't | fixing (`chore/vendor-opencv`) |
| W2 | REVIEW overstates PA's tests (one `MergeReads` test) and undercounts EA's fake-clock cases (44 + 11, not ~25) | noted in HARVEST |

## Provenance notes

- PA's `LICENSE` in the clone was created locally on 2026-12-10, not by upstream; MIT rests on the owner's word.
- RS's MIT notice names "2020 Alexander Drozdov", likely a copied template; kept as written.
- EA's docs claim RS and PA have no licence.
