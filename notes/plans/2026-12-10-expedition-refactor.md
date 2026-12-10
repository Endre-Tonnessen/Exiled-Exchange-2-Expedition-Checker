# Expedition refactor (ROADMAP §18) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** make rune tracking right on the owner's setups (4K, 1440p, 2560×1080 ultrawide) by letting the
reward text decide which runes a row has, and vision only which of them are gilded, measured end to end
on the 49 committed fixtures.

**Architecture:** today vision decides first: `lookupCombination` keeps only recipes with the vision's cell
count, and a text row without a detected strip gets no runes. The plan reverses that. The text picks the
recipe (rune list and count). Vision reports strips and a per-column gold profile; the renderer cuts the
strip into the recipe's N slots and reads gilding per slot. The price path (`parseLine`, `price-match.ts`,
`WindowsOcr.ts`, OCR timing) is not touched by any task.

**Tech Stack:** TypeScript, Vue 3 (renderer), Electron main + worker with OpenCV.js (vendored 4.12.0), vitest.

**Spec:** this document's Design section, plus `notes/expedition/REVIEW.md` and `FINDINGS.md`.

## Design (agreed with the owner, 2026-12-10)

### What was measured

| Measure | Result | Source |
|---|---|---|
| Rune suite, rows found | 274/351, but 4 fixtures report more rows than exist (7/6) and rows pair with truth **by index** | `panel-detection.test.ts` `grade()` |
| Rune suite, cell counts exact | 199/351 | same |
| Gilding (cage) where truth exists | 135/144 | same |
| OCR replay, rows matched | 313/351; RH 1280 px 37/66 (28 phantoms), 2560 68/69, 3840 38/38 | `ocr-replay.test.ts` |
| **Rune list from text alone**, truth text | 326/351 unique, **0 wrong** of 323 gradable | throwaway spec, 2026-12-10 |
| **Rune list from text alone**, OCR text | 273/313 unique, **0 wrong** of 270 gradable | same |

The 40 OCR rows that don't resolve from text alone, by cause:
- **16, level-0 vs level-20 skill variants.** "Skill: X" carries no level. A coarse rune count (3 vs 6) separates them.
- **16, a misread quantity prefix.** "lx" and "'x" are dropped instead of being read as 1x (B5).
- **7, "(Level N)" gem names.** The table stores `level: 0` with the level baked into the name, and `isFewCharsAway` treats the differing digits as a typo.
- **1, no match** ("o IX Lady Hestra's Rune of Winter").

By resolution, rune rows found:

| Width | Rows found |
|---|---|
| 1280 | all found, but cell counts only 27/66 |
| 1920 | 101/104 |
| 2560 | 44/69 |
| 3840 | 27/38 |
| exile-appraiser crops | 10/36 (uniques tab 0/11) |
| RS 1080p | cell counts 0/4 |

### What the other tools teach (read-only pass, 2026-12-10)

- **Capture area.** PA stores a user box in absolute pixels. RS keeps a table of positions per resolution. RH takes a rough user box and finds the panel inside it by its frame edge. EA uses window fractions, or locates the panel with full-window OCR. P2P matches a template and first resizes every frame to 1440 px height.
- **The game scales its UI by height, and the panel is left-anchored** (P2P `GameView.cs`, RS profiles: 3440×1440 = 2560×1440). So 2560×1080 should behave like 1080p. Inferred, not seen: no ultrawide capture exists.
- **Icons sit above the text on rows with 5-6 icons, beside it on 2-4** (RS `RuneIconFingerprinter.cs:17-19`). So "icons above text" depends on the icon count, not only on resolution. RS searches from 3.0 text heights above to 2.0 below the text line; RH takes the band containing the text, else the nearest band above.
- **Slots predicted from the recipe count:** RH `TilesForRow`. It rejects a strip whose pitch is outside 0.6-1.5× the band height, or whose seams are too uneven.
- **Gilding thresholds:**
  - RS: ring share ≥0.15, with 0.09-0.15 dropped as ambiguous. On real fixtures, gilded cells read 0.28-0.47 and plain ones ≤0.02.
  - P2P: hue 12-28, saturation ≥125, ring share ≥0.14.
  - These are hypotheses to test, not values to adopt.
- **EA's uniques tab** (no prefixed rows) isn't detected by EA either. It's a limit of anchoring on text.

### Approaches considered

1. **Tune the current vision-first detector** against the existing suite. Rejected: the suite pairs rows by index and counts extra rows as hits, and cell-finding errors cascade into wrong names.
2. **Vision waits for the OCR text and gets each row's rune count.** Rejected: it couples the two paths, which CLAUDE.md keeps independent on purpose (neither waits on the other).
3. **Chosen: name-first in the renderer.** Vision reports strips with a gold profile, independently of OCR. The renderer joins strips to text rows, takes N from the recipe, and reads gilding per slot. Both paths stay independent, the price check is untouched, and the slot logic is a pure renderer function, testable from recorded vision output without OpenCV.

### Owner decisions (2026-12-10)

| # | Decision | Answer |
|---|---|---|
| REVIEW 1 | Where to start | Scoring first, then name-first; the rest of Tier 1 along the way |
| REVIEW 2 | Commit captures with OCR snapshots | No new captures unless nothing else works; the 49 existing fixtures are the corpus |
| REVIEW 3 | Faster OCR process | Deferred; when picked up, resident PowerShell (no new dependency) |
| REVIEW 4 | Gate before OCR | Deferred, measure first |
| new | Capture region | Keep the user region for OCR; vision finds the panel inside it (RH) |

### Goals, non-goals, anti-goals

- **Goals:**
  - Rune names right whenever the text resolves.
  - Gilding right per slot on the owner's three setups.
  - Every accuracy claim backed by a test number.
- **Non-goals:** the OCR engine, a gate, row stability, request ids (REVIEW options 4-7 stay in ROADMAP §18); the Uniques tab.
- **Anti-goals:**
  - Any change in price-check timing or accuracy.
  - A rune name shown as resolved when it is ambiguous.
  - New captures taken when the fixtures could have answered the question.

## Global Constraints

- **Price check unchanged.** No task edits `parsing.ts`, `price-match.ts`, `WindowsOcr.ts`, `ocr-text-repair.ts` or the OCR half of `Shortcuts.ts`. The OCR replay floor (`ocr-baseline.json`, 313/351) must not drop.
- **Off means off.** With `trackRunes` unset, no detection work and no rune join. Keep `runesForTextRow`'s early return.
- **Opt-in layer.** A rune failure never stops or delays the OCR reply.
- **Baselines are floors.** Re-record only after an improvement (`UPDATE_RUNE_BASELINE=1`, `UPDATE_OCR_BASELINE=1`, and the new `UPDATE_RUNE_REPLAY_BASELINE=1`), and print old → new.
- **No new captures** (owner). If a task cannot be checked without one, stop and report the exact gap.
- **Repo rules:** comments say why and cite measurements; no agent attribution in commits or PRs; nothing personal in fixtures; `npx --no -- <tool>`.
- **Verify once per task:**
  - renderer: `cd renderer && npx --no -- vue-tsc --noEmit && npx --no -- vitest run && npm run lint`
  - main: `cd main && npx --no -- tsc --noEmit && npx --no -- vitest run && npm run lint`
- **Branches:** each task is a branch off `feat/expedition-refactor` and a PR into it.

## Review Focus

1. **A text row whose name is ambiguous** (skill L0/L20 with no count hint, or two quantities). Expected: runes show as unknown, never a guess. Task 4 pins it.
2. **A strip whose width doesn't fit the recipe's N slots** (pitch outside 0.6-1.5× band height). Expected: names still shown, gilding `null`, no shifted slots. Task 6 pins it.
3. **Two strips near one text row** (a 6+ icon row's band above, the next row's beside). Expected: the row claims the nearest strip in its zone, and a strip goes to at most one row. Task 3 pins it.
4. **`trackRunes` off.** Expected: no vision request and no join; the renderer output is identical to the price-only path. Task 5 pins it.
5. **A row with two gilded slots** (D4, common in RS captures). Expected: both reported; nothing stores a single slot. Task 6 pins it on RS 1440p-6.

---

### Task 1: Honest rune-suite row count, and vision snapshots

**Files:**
- Modify: `main/specs/vision/expedition-runes/panel-detection.test.ts` (`grade`, `Scorecard`, the totals table)
- Create: `main/specs/fixtures/vision/<image path>.vision.json` (49 files, written in update mode)
- Modify: `main/specs/fixtures/baseline.json`, `main/specs/fixtures/README.md`

**Interfaces:**
- Produces: vision snapshot schema `{ schema: 1, image, width, height, region, result: RuneDetectionResult }` (`RuneDetectionResult` from `main/src/vision/expedition-runes/RuneDetector.ts`, without `elapsed`). Task 3 reads it.

- [ ] **Step 1: Write the failing tests.**
  - `it("counts extra detected rows as phantoms, not hits")`: grade a fake truth of 6 rows against 7 detected and expect `rowsFound === 6` and `rowsPhantom === 1`.
  - `it("vision snapshots match the current detector")`: for each fixture, `detectExpeditionRunes` output (minus `elapsed`) deep-equals its `.vision.json`.
- [ ] **Step 2: Run** `cd main && npx --no -- vitest run specs/vision/expedition-runes`. Expect FAIL: no `rowsFound`, no snapshots.
- [ ] **Step 3: Implement.**
  - Add `rowsFound = min(detected, expected)` and `rowsPhantom = max(0, detected - expected)` to `Scorecard`. The totals line prints `rows 270/351 (+4 phantom)` style.
  - Keep `rowsDetected` in the baseline for continuity.
  - In update mode, write the snapshots. A comment in `grade` says rows still pair by index, and that the end-to-end score is Task 3's.
- [ ] **Step 4: Re-record** with `UPDATE_RUNE_BASELINE=1`. Then run the suite. Expect PASS, with TOTAL rows found ≤ 274 and phantoms = 4.
- [ ] **Step 5:** Update the README's accuracy line, and FINDINGS R3 → fixed. Commit.

### Task 2: Extract the row join (REVIEW Tier 2 #11)

**Files:**
- Create: `renderer/src/web/expedition-check/row-join.ts`, `renderer/specs/expedition-check/row-join.test.ts`
- Modify: `renderer/src/web/expedition-check/WidgetExpedition.vue:713-723` (`runesForTextRow` calls the new function)

**Interfaces:**
- Produces:
  - `export interface TextBand { y: number; height: number }` (fractions of the region)
  - `export interface RuneBand { y: number; height: number; cells: unknown[] }`
  - `export function joinRows<T extends RuneBand>(text: TextBand[], strips: T[]): (T | null)[]`. One entry per text row; a strip goes to at most one row.

- [ ] **Step 1: Write the failing tests:**
  - `centre inside a band joins`
  - `centre exactly on the band edge joins`
  - `centre between bands gets null`
  - `a zero-cell band is never joined`
  - `two text rows never claim the same strip`

  Each test asserts the returned array.
- [ ] **Step 2: Run** `cd renderer && npx --no -- vitest run specs/expedition-check/row-join.test.ts`. Expect FAIL.
- [ ] **Step 3: Implement** today's rule (the centre must fall inside the band) plus the at-most-once rule. Behaviour is otherwise unchanged; Task 5 widens it.
- [ ] **Step 4:** Run the full renderer verify. Expect PASS; the OCR replay floor is unchanged.
- [ ] **Step 5:** Commit.

### Task 3: End-to-end rune replay score (REVIEW Tier 1 #4)

**Files:**
- Create: `renderer/specs/expedition-check/replay-support.ts`. It holds snapshot loading, truth walking and the line↔truth matching moved out of `ocr-replay.test.ts`; that file now imports them.
- Create: `renderer/specs/expedition-check/rune-replay.test.ts`, `main/specs/fixtures/rune-replay-baseline.json`

**Interfaces:**
- Consumes: Task 1's vision snapshots, Task 2's `joinRows`, `resolveRowRunes` (`rune-value.ts`).
- Produces: `export interface RuneReplayScore { truthRows: number; joined: number; countRight: number; runesRight: number; gildGraded: number; gildRight: number; phantomStrips: number; textUnique: number }`. Tasks 4-7 add their numbers to this one score.

- [ ] **Step 1: Write the test.** For every fixture with both snapshots, map each matched truth row to its OCR line box. Convert that box to region fractions: the OCR words are pixels of the same image, and `region: null` means the whole image. Then join with `joinRows` and score the **current vision-first path**:
  - `runesRight`: every runeId equals truth.
  - `gildRight`: per slot, where truth has `carriesForward`.
  - `textUnique`: from the text-only resolution, the throwaway's logic made permanent.

  It prints a per-group table (own, EA, RH per width, RS) and fails only below the floor, like the other suites.
- [ ] **Step 2: Record** with `UPDATE_RUNE_REPLAY_BASELINE=1`. Expect `textUnique` 273 over 313 OCR-matched rows. If it differs, stop and report: the throwaway's number is the cross-check.
- [ ] **Step 3:** Run the renderer verify. Expect PASS; `ocr-replay` is still 313/351.
- [ ] **Step 4:** Add the README section "Rune replay": what each column means and today's numbers. Commit.

### Task 4: Resolve the recipe from text, without the cell count

**Files:**
- Modify: `renderer/src/web/expedition-check/rune-identity.ts`, `renderer/specs/expedition-check/rune-identity.test.ts`

**Interfaces:**
- Produces: `export function resolveRecipe(table: CombinationTable, rawRowText: string, countHint?: number): RecipeLookup` with

  ```ts
  type RecipeLookup =
    | { status: "resolved"; recipe: Combination; cleaned: string }
    | { status: "ambiguous"; reason: "level" | "quantity" | "name"; candidates: Combination[]; cleaned: string }
    | { status: "no-match"; cleaned: string }
  ```

  `lookupCombination` stays exported and unchanged until Task 5 removes its last caller.

- [ ] **Step 1: Write the failing tests:**
  - `"lx Chaos Orb" and "'x Chaos Orb" read quantity 1` (rune side only; `parseLine` untouched)
  - `"Uncut Skill Gem (Level 19)" resolves to the level-19 entry, not 18 or 20`
  - `fuzzy matching refuses names whose digits differ` (EA's rule)
  - `"Skill: Rain of Blades" is ambiguous/level without a hint, and resolves with countHint 3 or 6`
  - `countHint never overrides a unique text answer`
  - `every one of the 322 recipe names resolves to itself` (Tier 1 #3, round trip)
  - `no recipe name resolves to a different recipe through one edit` (Stone/Storm)
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.**
  - Widen the garbled-quantity branch of `normalizeComboRowText` to read a lone digit lookalike before `x` as 1 (`l`, `I`, `|`, `'`). Keep it narrow; the existing "never mistakes a real name" test still holds.
  - Compare levels as `normalizeComboRowText(c.name).level ?? c.level`.
  - Add the digit-equality guard to the fuzzy step.
  - Apply `countHint` only to split candidates whose `runes.length` differs.
- [ ] **Step 4:** Run the renderer suite. Then re-record the rune replay. Expect `textUnique` to rise from 273, with 0 wrong. Record the measured number in the commit message.
- [ ] **Step 5:** Update FINDINGS B5 (rune side fixed; price side open) and B3/B11 where they're resolved. Commit.

### Task 5: Name-first rows in the widget

**Files:**
- Modify: `renderer/src/web/expedition-check/rune-value.ts` (`resolveRowRunes`), `rune-display.ts`, `WidgetExpedition.vue` (`runesForTextRow`), `row-join.ts`
- Test: `renderer/specs/expedition-check/rune-value.test.ts` (new), `rune-display.test.ts` (new, Tier 1 #1)

**Interfaces:**
- Consumes: `resolveRecipe` (Task 4), `joinRows` (Task 2).
- Produces:
  - `resolveRowRunes(table, ratings, rewardText, strip: RuneBand & { cells: Array<{ carriesForward: boolean; tier: ResolvedRune["tier"] }> } | null): ResolvedRune[]`, returning one entry per **recipe** rune.
  - `ResolvedRune.carriesForward` becomes `boolean | null`, where `null` means vision didn't confirm.
  - `joinRows` gains a search zone: from 3.0 text heights above the text row to 2.0 below (RS). Inside it, the containing band wins, then the nearest band above.

- [ ] **Step 1: Write the failing tests:**
  - `a resolved name with no strip shows its runes with carriesForward null`
  - `a strip whose cell count equals the recipe's carries gilding per slot`
  - `a strip whose cell count differs gives names with null gilding (no shifted slots)`
  - `an ambiguous name gives no runes`
  - `the strip's cell count is the countHint`
  - `joinRows claims a band above the text inside the zone`
  - `with trackRunes off, runesForTextRow returns [] and nothing is resolved`
  - `rune-display`: trap beats great; unrated is silent; `null` gilding never shows a "propagates" marker (both modes)
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.** Update `ExpeditionRow.vue` and the settings preview only as far as the type change needs. A `null` cell renders like a plain one. Move `rune-replay.test.ts` to the new `resolveRowRunes` signature.
- [ ] **Step 4:** Re-record the rune replay. Expect `runesRight` to rise to about `textUnique`, and `joined` to rise on RH 2560/3840. Gilding must not drop.
- [ ] **Step 5:** Commit. This is the first point worth an in-game check, because names now show without vision: put it in the PR's "Not verified".

### Task 6: Vision reports a gold profile; slots come from the recipe

**Files:**
- Modify: `main/src/vision/expedition-runes/RuneDetector.ts`, `panel-detector.ts` (additive: a profile per row band)
- Create: `renderer/src/web/expedition-check/rune-slots.ts`, `renderer/specs/expedition-check/rune-slots.test.ts`
- Modify: `resolveRowRunes` (Task 5) to use `rune-slots.ts` when the strip's cell count disagrees with the recipe's

**Interfaces:**
- Produces:
  - `RuneRowResult.strip?: { x: number; width: number; goldProfile: number[] }`. The fractions are of the region. `goldProfile` holds the per-column share of gold-band pixels on the band's top and bottom border rows, with a fixed 96 bins across `width`.
  - `export function slotsForStrip(strip: { x: number; width: number; height: number; goldProfile: number[] }, count: number, regionAspect: number): { gilded: boolean | null }[] | null`. It returns `null` when the pitch per slot is outside 0.6-1.5× the band height (RH).

- [ ] **Step 1: Write the failing tests.** Synthetic profiles:
  - `N equal slots, two gold peaks → slots 1 and 5 gilded` (D4)
  - `a weak peak in the ambiguous band → null for that slot` (RS 0.09-0.15)
  - `pitch out of range → null`

  Plus a replay assertion: RS 1440p-6 gilding is no worse than Task 5's.
- [ ] **Step 2: Run.** Expect FAIL.
- [ ] **Step 3: Implement.** Choose the slot gold threshold by measuring on the 175 truth cells with `carriesForward`, using the RS/P2P numbers above as starting hypotheses. Comment the chosen value with the measurement.
- [ ] **Step 4:** Re-record the vision snapshots (Task 1) and the rune replay. Re-measure the detector cost (I-6: median of 20 runs on `full_live_images`) and record it in the README.
- [ ] **Step 5:** Commit with the before/after table per group.

### Task 7: Scale to a reference height, and find the panel inside the region

**Files:**
- Modify: `main/src/vision/expedition-runes/RuneDetector.ts`, `panel-detector.ts`
- Modify: the ground-truth JSONs: add `screenHeight` where it is known
  - RH: from the folder width at 16:9
  - RS: from the file name
  - own: ask the owner, else leave unset
- Test: `main/specs/vision/expedition-runes/panel-detection.test.ts` (loose-crop variants)

**Interfaces:**
- Produces:
  - `detectExpeditionRunes(screenshot, rect, opts?: { referenceHeight?: number })`. The crop is scaled by `1440 / screenshot.height` before detection, and only for vision.
  - A panel locator inside the region: the right frame edge, as in RH `PanelPreparation.cpp:36`.

- [ ] **Step 1: Write the failing tests.** Generate loose-crop variants of five well-scoring fixtures in the test, after RH `TestScenes.h`: pad with dark, bright and noisy surround, fixed seed. Each must score within 1 row of its unpadded score. Then the replay groups RH 1280 and RS 1080p must not drop.
- [ ] **Step 2: Run.** Expect FAIL on the padded variants.
- [ ] **Step 3: Implement.** Fixtures without `screenHeight` run unscaled.
- [ ] **Step 4:** Re-record. Report per group, and the detector cost after scaling.
- [ ] **Step 5:** Update the CLAUDE.md fact "a row is only detected when its height is 8-40% of the region's width" if the locator changes it. Commit.

### Task 8: Remaining Tier 1 tests

Independent of Tasks 1-7; can run in parallel with any of them.

- [ ] `buildPriceIndex` and `resolvePrice` boundaries (Tier 1 #2): 0.84 rejected, 0.92 "exact", prefix ≥10, shortest-key choice. Tests only. If one exposes a bug, log it in FINDINGS and do not fix it here (price path).
- [ ] `electron-builder` packing (#7): `asarUnpack` contains the `.ps1` glob; `extraResources` carries `vendor/opencv`.
- [ ] Ratings integrity (#8): every rated id is a rune in the recipe table; every rating value is valid.
- [ ] BGRA order (#9, audit I-3): a synthetic gold BGRA buffer classifies gold, and the byte-swapped buffer doesn't. Uses the vendored OpenCV.
- [ ] Commit; tick the items in REVIEW.md.

### Task 9: Close out

- [ ] Run the final verify for both packages. Update REVIEW.md's status columns, ROADMAP §18, FINDINGS, and `main/specs/fixtures/README.md` with the measured numbers.
- [ ] Release-PR "Not verified" list:
  - names shown without vision, in game
  - gilding at 4K, 1440p and 2560×1080 in game
  - price-check timing with runes on and off (R7)
  - the ultrawide height model

## After this plan (ROADMAP §18, not scheduled)

- REVIEW options 4-7: request ids, resident PowerShell, the gate, row stability.
- The B5 price-side fix (shared normaliser, option 3), guarded by the OCR replay floor.
- RH 1280 OCR phantoms (G6; EA's vertical-text retry is a lead).
- Two-band rows beyond what the Task 5 search zone catches (no tool solves it).
- New captures, only if the "Not verified" list can't be answered otherwise: ultrawide, a hovered row, two gilded runes in our own capture.
