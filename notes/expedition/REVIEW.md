# Expedition design review: data, OCR, tests

Scoping for [ROADMAP: Expedition OCR and row recognition](../../ROADMAP.md#18-expedition-ocr-and-row-recognition-refactor-improve-test).
No code changed. 2026-12-10.

**Bottom line.** The price check's logic is sound, but most of it can't be tested: the
panel state machine, row join, value tiers and poll timing live inside
`WidgetExpedition.vue`, and the OCR bridge imports `electron`. The other tools are not
ahead on the OCR engine (all but RuneHelper use Windows OCR too). They are ahead on
**tests built from recorded OCR output** and on **cheap work-skipping before OCR**.
So: make the code testable first, record a corpus, then change behaviour.

How this differs from [AUDIT.md](AUDIT.md): the audit checks *claims* (true or false,
with sources). This review challenges *design* and ends in options for the owner to pick.

Sources: one subagent read our code; two read the `external/` clones
(PoeAncientsPriceHelper = PA, RuneshapePriceChecker = RS, RuneHelper = RH,
exile-appraiser = EA, poe2pricer = P2P), starting from `notes/prior-art/`. Nothing there
was built or run. Points marked *(inferred)* were not read directly.

## Our pipeline today

| Stage | Where | Notes |
|---|---|---|
| Poll timer | `WidgetExpedition.vue:466-552` | 700 ms while the panel is open, else the user interval (default 3 s) |
| Screenshot | `Shortcuts.ts:391` | synchronous, cost never measured |
| Crop → PNG → temp file | `WindowsOcr.ts:99-114` | cost never measured |
| OCR | `windows-ocr-recognize.ps1`, a new `powershell.exe` per scan | ~300 ms wall, ~18 ms of it the engine (five runs, not recorded; I-7) |
| Line boxes, quantity repair | `WindowsOcr.ts:124-137`, `ocr-text-repair.ts` | |
| Panel state, parse, price | `WidgetExpedition.vue`, `parsing.ts`, `price-match.ts` | |
| Rune vision (opt-in) | worker, `panel-detector.ts`, `RuneDetector.ts` | 2.2-3.6 ms (I-6, not recorded) |
| Join + identity | `WidgetExpedition.vue:713-723`, `rune-identity.ts`, `rune-value.ts` | by vertical position |

## Challenge 1: how we use the data

- **Three normalisers with no shared contract.** `parsing.ts` (`normalize`, `LEADING_NOISE`),
  `rune-identity.ts` (its own garbled-quantity class `[0-9IOlD|Q]`) and `ocr-text-repair.ts`
  (`[IO]+X` only) each handle the quantity token differently. "lx Chaos Orb" gets its
  quantity on the rune side but not the price side. Nothing tests them against one corpus.
- **Fuzzy tolerances are unmeasured.** `price-match.ts:41-44` (prefix ≥10, fuzzy ≥6,
  0.84, "exact" at 0.92) were ported from PA; `isFewCharsAway` uses 1-2 edits. Both
  EA and P2P add a rule we lack: **digits in a name must match exactly**, and a tie is
  refused, not guessed.
- **Prefix match picks the shortest key** (`price-match.ts:65-78`) and reports it as
  `exact: true`; nothing appears to read that flag *(inferred)*. A fuzzy price shows
  with no marker.
- **Recipe near-names.** "Stone Rune"/"Storm Rune" and Lesser/Greater pairs are 1-2
  edits apart. A misread between them could resolve to the wrong recipe with
  `status: "resolved"`, the failure `rune-identity.ts` exists to prevent. Unproven: a test
  over all 322 names will settle it.
- **Level narrowing is mostly inert.** In the table, names like "Uncut Skill Gem (Level 19)"
  keep the level in the name with `level: 0`, so `lookupCombination`'s level filter never
  narrows them. Cell count rescues it today. The refresh script could fill `level` from the
  name; it kept the old convention to make the 2026-12-10 refresh a pure addition.
- **A misread quantity picks the wrong recipe silently.** 7 name + cell-count groups differ
  only by quantity (Arcanist's Etcher 2x vs 4x). A dropped quantity gives "ambiguous"
  (right); a wrong one gives the other recipe's runes.
- **Literals inside the Vue file:** price categories, timing constants, the "runeshape"
  title (matched twice with different logic).

## Challenge 2: how the OCR is built

- **Overhead is the cost, not the engine:** ~94% of a scan is process start, WinRT loading
  and the PNG round trip. PA, RS and P2P call Windows OCR in-process; EA keeps one
  PowerShell resident with a JSON-line protocol (8 s request timeout, restart on failure)
  and measured ~100 ms per located-box OCR and 1 ms for an unchanged frame.
- **No work-skipping (C7).** Every poll OCRs. EA skips unchanged frames with a 64 px grey
  thumbnail diff (changed at mean ≥2 or ≥0.4% of pixels by ≥16) and backs off while nothing
  is found. RS gates on a strip: brightness >120 **and** ≥60 near-black pixels, 3 passes to
  open or close. PA gates on 60 sample points over the right 58%, 100/80 hysteresis, but
  its own margin is thin (ambient 105 vs panel 101).
- **No request ids.** Poll and hotkey replies share `pollSentAt`; the code admits
  misattribution (`WidgetExpedition.vue:775-786`). Rune rows and OCR text arrive as
  separate events and are joined with no frame check, so after a panel change without a
  close, old geometry can pair with new text until the next rune reply.
- **Join has no tolerance.** An OCR line whose centre falls between rune bands gets no
  runes. A missed cell shifts every later rune id and changes the cell count used for the
  lookup. RH cross-checks the detected cell count against the recipe's rune count.
- **Bridge fragility:** success means "stdout not empty"; a PowerShell warning on stdout
  breaks `JSON.parse`; a line with no words gives `y: Infinity`; killed runs leave PNGs in
  `%TEMP%`; Constrained Language Mode would block the `AsTask` reflection *(inferred)*.
- **Packaging:** the script once went missing from installed builds. The fix
  (`asarUnpack` + `resolveOcrScriptPath`) has a string test only; nothing checks the
  YAML glob or the built output.
- **Rune vision diagnostics are dropped:** the renderer receives `diagnostic` but never
  shows it, so "zero rune rows, prices fine" stays silent. A WASM Mat leak in
  `RuneDetector.ts` (the cell-crop `roi` view was never deleted) *(verified and fixed in
  `fix/final-review`, FINDINGS R39)*.
- **Preprocessing.** We send the crop as is. PA inverts and upscales 3x; RS binarises
  per row; EA found ×1.5 and ×2 scaling *worse* than ×1 or ×3. A cheap A/B on our
  fixtures would show whether invert or ×3 helps; until then, leave it.

## Challenge 3: how we test

**Tested:** `parsing.ts`, `price-match.ts` (small synthetic index), `rune-identity.ts`,
the recipe data, `normalizeQuantityPrefix`, `resolveOcrScriptPath`, row-stack geometry,
and panel detection over 11 BMP captures (grade fails only on a drop; skips without the
OpenCV WASM).

**Not tested:** everything in `WidgetExpedition.vue` (panel state, `assignValueTiers`,
`runesForTextRow`, poll guard), `rune-display.ts` (decides what the player is warned
about), `buildPriceIndex`, `WindowsOcr.ts` line mapping, the `.ps1` JSON contract,
`Shortcuts.ts` (including the hard rule "no rune work when off"), the IPC payload shape,
vision internals in isolation, BGRA byte order (I-3).

**The biggest gap: no recorded OCR corpus.** The fixtures' `rewardText` and `runeId`
ground truth is stored but used by no test. Misread rules (I→1, "Gemeutter") rest on
playground captures under `own/`, outside the repo.

What the others do better:

| Tool | Approach worth copying |
|---|---|
| EA | Screenshot + stored `*.ocr.json` pairs, so matching tests run without the OCR engine; a script regenerates the snapshots. Scan loop tested with a fake clock (~25 cases). |
| RH | Golden files (rows serialised and compared, `--bless` to update) and truth files scored for phantom/missed rows, exact text and quantity, with a floor. Perturbed variants (dim, 4K, loose crop). |
| RS | Ground truth with an ambiguous band and decoy placements that must fail, so gilding tests discriminate. Has a two-gilded-row capture (a user's; don't copy, capture our own). |
| PA | Real misreads pasted as test strings; `MergeReads` tested as a pure function with fake timestamps. |

## CANDIDATES folded in

- **C1, row stability.** PA's `MergeReads` is the model: one slot per row by Y (±20 px),
  exact read locks, fuzzy needs two agreeing reads, missed read keeps the streak, the
  slot stores the *resolved key*, not OCR text. Its weakness: a lock is sticky, so a panel
  change can lag a pass or two. P2P identifies rows by a grey picture instead (same row
  0.92-1.00, different ≤0.73); EA and RS have no text stability. Build it as a pure
  renderer function; first record how often a single bad read flashes a wrong price.
- **C4, row by cell regularity.** No tool besides RS does it; RH uses recipe count to
  place tiles. Cheaper first step: RH's **cell-count cross-check** against the resolved
  recipe. Keep C4 itself as a later experiment; rows pass 17/19 today.
- **C7, gate before OCR.** Three designs exist: brightness (PA, thin margin), brightness +
  dark-pixel count on a strip (RS), thumbnail diff with back-off (EA, measured, no
  panel-colour dependence). EA's diff answers "did anything change"; a panel gate answers
  "is it open". Measure our panel against busy backgrounds before choosing; one gate, not two.

## Unit tests to add

**Tier 1: no refactor, start here.**

1. `rune-display.ts`: `rowHighlights`, `markerText` (trap beats great, unrated silent, both modes).
2. `buildPriceIndex` and `resolvePrice` boundaries: 0.84 rejected, 0.92 "exact", prefix ≥10, shortest-key choice, digit fold.
3. Recipe round trip over all 322: each name resolves to itself; no near-name resolves to another recipe (Stone/Storm). May expose a bug.
4. Fixture join: for each ground-truth row, `resolveRowRunes(rewardText, cells)` equals the recorded `runeId`s. The data exists.
5. A shared misread corpus run through both `parseLine` and `normalizeComboRowText`, asserting they agree on name and quantity.
6. `parseLine` edge cases: "lx", "IX", trailing `xO`, 999 clamp, name-length bounds.
7. Packaging: `electron-builder.yml` `asarUnpack` contains the script glob.
8. Ratings integrity: every rated id is a known rune; rating values valid.
9. BGRA order (I-3): a gold BGRA buffer classifies gold, the swapped bytes don't (needs the OpenCV WASM).

**Tier 2: small extractions, behaviour unchanged.**

10. `panel-state.ts`: `panelSignal` + a transition `(state, reply, fromPoll) → state` (strong opens, weak poll never opens, two empties close, skipped changes nothing).
11. `row-join.ts`: centre in band, on an edge, between bands, zero-cell band.
12. `assignValueTiers` exported: one row, ties, nulls.
13. `ocr-lines.ts` (no electron import): bridge JSON → lines; `{ok:false}`; a warning line before the JSON; empty `words`.
14. Poll scheduler with an injected clock: in-flight guard clears after 5 s.
15. `runOcrAndReply` with injected screenshot/OCR/detector: with runes off, the detector is never called; a rune failure doesn't stop the OCR reply.
16. Vision helpers on a plain `{data, rows, cols}` view, testable without OpenCV.

**Tier 3: corpus and goldens (after Tier 2).**

17. Record OCR output per committed fixture (`*.ocr.json`, EA-style; check for personal data) and replay it through parse → price key → rune ids as a golden file, RH-style, with phantom/missed counts and a floor.
18. Gilding fixtures with decoys and a hovered row (C2/C3 evidence).

## Do we need to recognise runes at all?

Not their names. Measured on the 322-recipe table (2026-12-10): 260 of 284 reward names
fix the exact rune list on their own; the other 24 need the quantity too (Arcanist's
Etcher 2x/4x/6x), which OCR reads anyway. So identity needs only text, as today.

Pixels are still needed for **gilding** (which runes propagate), the point of the feature.
But the name also gives the **rune count**, so vision could stop *finding* cells and just
test for a gold frame at positions predicted from that count (RH's `RuneTileLocator`
places tiles from the recipe count). That drops the "missed cell shifts every later
rune" failure and most of the calibration dependence (C4's goal, cheaper).
Unverified premise: the panel always shows the recipe's runes, in recipe order.

## Refactor options, ranked

| # | Option | Value | Cost | Risk to the price check |
|---|---|---|---|---|
| 1 | **Testability first:** Tier 1 tests, then the Tier 2 extractions | Safety net for everything below; catches the class of bug the packaging miss was | Low-medium | None, behaviour unchanged |
| 2 | **OCR corpus + golden replay** (Tier 3, item 17) | Turns in-game checks into confirmations; lets matching rules be tuned on data | Medium (capturing) | None |
| 3 | **One text-normalisation module** for price and rune paths, with digit-identity and tie refusal | Removes the three-way divergence; fixes "lx" on the price side | Low-medium | Low, if run over the corpus first |
| 4 | **Request ids / frame id on both events**, and drop stale rune rows | Fixes misattribution and stale geometry pairing | Low | Low |
| 5 | **Resident OCR process** (EA's design) | ~280 ms per scan back; less `%TEMP%` litter | Medium | Medium: timing changes, needs the corpus and an in-game check |
| 6 | **C7 gate + skip-unchanged** | Idle cost drops to a capture and a diff | Medium | Medium: a wrong gate hides prices; measure first |
| 7 | **C1 row stability** | Stops one-frame wrong prices | Medium | Low-medium: stale lock risk |
| 8 | **Rune join hardening:** cell-count check, join tolerance, show `diagnostic` | Fewer silent wrong names; the calibration failure becomes visible | Low | None (rune layer is opt-in) |
| 9 | **Name-first runes:** rune count from the recipe, gilding tested at predicted positions | Simpler vision, no cell-finding errors | Medium | None (opt-in layer); verify the premise on fixtures first |
| 10 | **C4 cell-regularity row finding** | Removes calibration dependence | High | None, but unmeasured gain; 9 may make it unnecessary |

Order: 1 → 2 → 3/4 → then 5-9 by what the corpus shows. 10 last.

## Decisions for the owner

1. Start with option 1? It is the only one with no behaviour change.
2. May captures with OCR snapshots be committed (option 2)? They must show no character
   or account names, which means cropping to the reward panel.
3. Resident PowerShell (option 5) or in-process OCR (a native module, a new dependency)?
4. Which gate for C7: EA's change diff, RS's panel test, or both measured first?

## Status and decisions (2026-12-10, later)

Plan: [notes/plans/2026-12-10-expedition-refactor.md](../plans/2026-12-10-expedition-refactor.md).

**Tests, checked against the specs:**

| Status | Tests |
|---|---|
| Done | #1 (`rune-display.test.ts`), #2 (`price-match-boundaries.test.ts`, Task 8), #3 (round trip over all 322, Task 4), #4 (`rune-replay.test.ts`, Task 3), #5 (parse corpus), #7 (`packaging-config.test.ts`, Task 8), #8 (`rune-ratings-data.test.ts`, Task 8), #9 (`channel-order.test.ts`, Task 8; settles I-3), #11 (`row-join.test.ts`, Task 2), #17 (OCR snapshots + replay) |
| Partial | #6 (via the parse corpus), #13 (`ocr-json.ts`) |
| Open | #10, #12, #14-16, #18 |

**Options:**
- Done: 2; 8 (row join extracted with one strip per text row, Task 2; a cell-count mismatch gives null slots, Task 5); 9 (name-first, measured: the reward text alone fixes the rune list for 292/313 OCR-read rows with 0 wrong, 294/296 gradable rows named); 1 (Tier 1 done, Tier 2 only #11).
- 3: rune side only (Task 4's `resolveRecipe`). The price-side fix (B5) is open, ROADMAP §18.
- 10: replaced by the panel locator (Task 7); it is guarded and on, and the busy-surround limit is recorded in `main/specs/fixtures/README.md`.
- Deferred: 4-7.

**Decisions:**

| # | Answer |
|---|---|
| 1 | Scoring first, then name-first |
| 2 | No new captures unless nothing else works |
| 3 | Deferred; resident PowerShell when picked up |
| 4 | Deferred, measure first |
| New: capture region | Keep the user region; vision finds the panel inside it |

## Not verified

(Settled 2026-12-10, see HARVEST.md: our recipe table matches RuneHelper's on all 322 entries and
exile-appraiser's 29 names; RuneHelper's source is poe2db too, so that is not independent.)

The `exact` flag being unread; the Mat leak (since verified and fixed, R39); Constrained Language Mode; whether
Stone/Storm actually mis-resolves; every latency figure from the other tools (none
claim one except EA). exile-appraiser has no prior-art note yet (it contains a
`CLAUDE.md` and `.claude/skills/`, not read).
