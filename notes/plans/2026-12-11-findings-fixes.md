# FINDINGS fixes: price correctness, chores, R7 (2026-12-11)

> For agentic workers: run with superpowers:subagent-driven-development. One task per implementer.

**Goal:** fix FINDINGS rows B7, R31, B6, B5 (price side), R20, W7, R21, and prepare R7 for the owner.

**Base branch:** `feat/expedition-refactor`. Each group is its own branch off it, PR'd into it and merged
with `gh pr merge --merge`. Group 1 = Tasks 1-2 (`fix/price-parse`), group 2 = Task 3
(`chore/findings-chores`), group 3 = Task 4 (`docs/r7-packaged-check`).

## Global Constraints

- Every fix starts with a failing test (TDD). Commit the test with the fix.
- **Guards, all must hold or improve:** OCR replay (`renderer/specs/expedition-check/ocr-replay.test.ts`,
  baseline `ocr-baseline.json`, total floor 313/351 matched) and rune replay
  (`rune-replay.test.ts`, `rune-replay-baseline.json`; `runesWrong` and `gildFalsePos` stay 0, no other
  number drops). Only re-record a baseline (`UPDATE_OCR_BASELINE=1` / `UPDATE_RUNE_REPLAY_BASELINE=1`)
  when every per-fixture number is equal or better.
- **No trades.** If a fix makes any single row/fixture worse while others improve, do not commit it:
  stop and report BLOCKED with the per-fixture old → new numbers. The owner decides trades.
- Report old → new for every guard number that moved (per fixture where it moved).
- `KNOWN_DISAGREEMENTS` in `renderer/specs/expedition-check/parse-corpus.test.ts` must shrink when a case
  now agrees (the test enforces it). Its expectations are the third-party sources', never ours.
- `price-match-boundaries.test.ts` pins today's behaviour; change a pinned expectation only on purpose,
  with a comment giving the reason and the FINDINGS row.
- Keep `normalize()`'s apostrophe → space (R30): price index keys depend on it.
- No new captures or fixtures from the game. Public repo: nothing personal in commits.
- Comments explain why, citing measurements; match the existing comment style. Don't strip comments.
- Commits: owner is sole author, **no Co-Authored-By or any agent attribution**.
- Commands (run inside the package): `npx --no -- vitest run`, `npx --no -- vue-tsc --noEmit`,
  `npm run lint` (renderer); `npx --no -- tsc --noEmit`, `npx --no -- vitest run`, `npm run lint` (main).
  Never a bare `npx`.

## Task 1: one shared quantity/name normaliser (B7, B6, B5 price side)

Files: `renderer/src/web/expedition-check/parsing.ts` (`parseLine`), `rune-identity.ts`
(`normalizeComboRowText`), a new shared module (e.g. `row-text.ts`), their specs.

Today the price path (`parseLine`) and rune path (`normalizeComboRowText`) extract the quantity and
name from the same OCR line with different regexes, and disagree on 14 pinned cases
(`KNOWN_DISAGREEMENTS`). Make one function that splits a raw row into
`{ quantity, explicitQuantity, rest }` (the name text before each side's own key-building), used by both.
Each side keeps its own key building: price side `normalize()` (spaces, apostrophe → space), rune side
spaceless `[a-z0-9]` key and level parsing.

Must fix:
- **B7:** `parseLine("5Exalted Orb")` → quantity 5, name `"exalted orb"` (today qty 1, name keeps the 5).
- **B6:** `parseLine("0RB OF ALCHEMY")` → name `"orb of alchemy"` (today `"alchemy"`: LEADING_NOISE eats a
  digit-led word that is really part of the name). Quantity: nothing in the string proves a count; keep 1
  unless the evidence says otherwise.
- B7 and B6 pull in opposite directions (a glued leading digit is a count in one, a letter misread in the
  other). Find a rule that tells them apart from the raw text (e.g. case before `normalize`, the
  0/1/5/8 digit-fold set, whether folding yields a word) and test both, plus near cases.
- **B5 price side:** the remaining disagreements in FINDINGS B5: leading junk before an `Nx` marker, bare
  `1 ` / `I ` prefixes without an x. Both paths should give the same quantity and name text for every
  corpus line, unless one side genuinely needs different output (then keep it in KNOWN_DISAGREEMENTS with
  the reason).
- Keep the rune side's deliberate decisions: `'x` is NOT read as 1 (RH 1280 test01), a lone `l`/`I`/`|`
  before x reads 1, `3 x Divine Orb` reads 3, garbled `DIX` markers are dropped, "Perfect Chaos Orb" must
  not become "Chaos Orb".
- Every guard holds (Global Constraints). Report KNOWN_DISAGREEMENTS count old (14) → new.

## Task 2: R31 ambiguous prefix match

File: `renderer/src/web/expedition-check/price-match.ts` and `price-match-boundaries.test.ts`.

The prefix stage (lookup of 10+ chars that a key starts with) returns the **shortest** matching key with
`exact: true`, so a truncated read (`farrul s rune`) gets a confident price for a shorter item
(`farrul s rune of grace`) rather than the one truncated (`... of the hunt`). Fix: a prefix match counts
only when it is unambiguous (exactly one key has that prefix); when several keys share it, the prefix
stage gives no answer and resolution continues to the fuzzy stage (which may also find nothing → "?").
Correctness over coverage: no price beats a wrong price. Update the pinned "picks the shortest key"
tests deliberately (comment: R31). Guards hold.

## Task 3: chores R20, W7, R21

- **R20:** add a `.gitattributes` text rule (e.g. `* text=auto` plus `eol` rules where needed; binaries
  stay binary). **Measure first:** before committing, run `git add --renormalize .` in a scratch check and
  report how many tracked files would change. If any would, list them and stop to report (do not commit a
  mass renormalisation). The goal is no rewrite of committed files' content/hashes.
- **W7:** record the last merged upstream tag in `LOCAL_DIVERGENCE.md` (find it from git: merges of
  `upstream` tags, `git describe`/`git log --merges`, `git tag --merged`). Say how it was determined.
- **R21:** bring `main/scripts` under `tsc` and ESLint, and `renderer/specs` under the renderer lint. Fix
  only what the new coverage flags; if that is large (more than ~20 issues or any non-trivial change),
  don't fix: list them in the report and widen coverage only as far as is clean.

## Task 4: R7 packaged-build check, prepared for the owner

Bring `RELEASING.md` up to date for building an installer that the owner runs to confirm the packaged app
loads OpenCV from `resources/opencv` on the first rune scan (it says a first run downloads OpenCV; that is
stale since OpenCV is vendored). Write the exact steps: build commands, where the installer lands, what
to click (enable rune tracking, first scan), and what to look for (rune names/gilding appearing, no error
dialog, where the log is), comparing the first press with runes on and off for timing.
