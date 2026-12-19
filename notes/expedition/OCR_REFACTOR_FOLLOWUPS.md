# Expedition OCR refactor: follow-ups

Moved out of `ROADMAP.md` §18 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail.

**Follow-ups from the execution** (one line each; the evidence is in FINDINGS R32-R37):
- Make the detector's pixel-sized constants scale-relative, then revisit reference-height scaling (re-add it; the code is gone). Started 2026-12-19: the row stack and the stray-line filter now measure borders as fractions of the width (#126, #127); still open: the line collapse (`minLineGapFraction` is a fraction of the HEIGHT, so one 16px border at 4K collapses into two lines and a sliver band; harmless so far) and a few fixed pixel values in cell finding (the 2px run merge, the 2px plate pad).
- Row-height floor (R45): replaced between two real borders by a structural test (`fix/r45-row-floor`, awaiting the owner's playtest); the floor still holds at crop edges (R47). Phantoms mix real ungraded rows with junk (R48).
- Locator: a busy surround still misses the right edge (3 of 5); its guard constant (100) comes from synthetic noise only.
- Gilding thresholds were fit and scored on the same corpus; false positives on RH are unmeasured.
- Count-mismatch slot cutting has no real-data check (no gradable gilded slot among the 15 rows).
- The 0.25 nearest-above cap rests on 4 rows.
- Own and EA fixtures have no `screenHeight` (owner to supply); the field is unused until scaling is revisited.
- Price-side B5 (a shared normaliser) and the two price-match behaviours R30/R31 belong together.

**After this plan, not scheduled:**
- Request ids, a resident PowerShell, a gate (skip OCR when the panel isn't open), and
  row stability across scans. Leads in `external/` (read-only; MIT): exile-appraiser's
  resident OCR process (`main/src/ocr/WinOcr.ts`, `win-ocr.ps1`: JSON lines, request ids,
  8 s timeout and restart), its change gate (`panel-scan.ts`: 64 px grey thumbnail) and
  matcher rules (`poe2/src/runeshape/match-core.ts`: digits must match, ties refused);
  PoeAncientsPriceHelper's `MergeReads` (`ScanEngine.cs`) and poe2pricer's `RowPicture.cs`
  for row stability.
- Untested pipeline parts: the PowerShell bridge's output parsing, the `ocr-text` IPC
  contract, and an installed build actually containing the OCR script (the docs audit
  found it missing once).
- The B5 price-side fix (shared normaliser, option 3), guarded by the OCR replay floor.
- A `rune-ratings.json` override in the user data folder: the shipped file sits inside
  `app.asar`, so an installed build can't edit it (`notes/expedition/README.md`).
- RH 1280 OCR phantoms (G6; exile-appraiser's vertical-text retry is a lead).
- Two-band rows beyond what the Task 5 search zone catches (no tool solves it).
- New captures, only if the release PR's "Not verified" list can't be answered otherwise: ultrawide, a hovered row, two gilded runes in our own capture.
