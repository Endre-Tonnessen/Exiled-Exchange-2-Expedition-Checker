# Expedition docs audit — design

**Date:** 2026-12-10. **Status:** awaiting owner approval.

## Why

The owner distrusts the Expedition docs as a whole, not only the items the Gnejs
cross-check found. They were assembled from mixed sources, partly by earlier agent
work. PoE2 1.0 (2026-12-11) brings no Expedition changes (owner checked the patch
notes), so whatever we confirm now stays valid.

## Goal

Every factual claim in the Expedition docs and data has a verdict and a cited
source, or is explicitly marked unsourced. Wrong claims get fixed, with the owner
deciding the contested ones.

**Non-goals:** writing the knowledge base from scratch (ROADMAP §14), any code change,
the OCR/row-recognition comparison (a separate piece of work, done next), the setup
walkthrough (goal 2).

**Anti-goal:** an audit that confirms claims by finding the same claim elsewhere.
Two sources copied from one community sheet are one source (as with the "Something
Fishy" pairing).

## Scope

- `notes/expedition/*.md` (7 docs, about 1,750 lines)
- `renderer/public/data/expedition/` (`rune-combinations.json`, `rune-ratings.json`, `README.md`)
- `guides/expedition-price-check.md`
- Expedition claims in `CLAUDE.md` ("Facts that are easy to get wrong") and ROADMAP §5, §6, §14
- The 10 open items in `notes/prior-art/poe-gnejs-expedition.md`, folded in

## Approaches

- **A. Claim ledger (chosen).** Extract each claim, tag its evidence class, check it
  against independent sources, and collect everything in one table. It catches
  unsourced claims and contradictions between docs.
- B. Review each doc on its own: cheaper, but it misses cross-doc contradictions and
  verdicts come out uneven.
- C. Rebuild the knowledge base first, then diff against it: the most work, and it
  rewrites before knowing what's wrong.

## How

1. **Branch** `docs/expedition-audit`, PR'd into `feat/expedition-refactor` (owner,
   2026-12-10: the branch for all large Expedition work, cut from the release
   candidate), which reaches `main` in one release PR (merge commit).
2. **Three subagents in parallel, split by topic rather than by doc**, so each one
   sees every doc's statements on its topic:
   - **Mechanic:** logbooks, rumours, sagas, islands, remnants, explosives, currency
     and vendors.
   - **Runes:** recipes, propagation and gilding, ratings, the strategy claims, and
     both JSON files.
   - **Implementation:** what CHECK, RUNE_PORT_PLAN, RUNE_TRACKING, OCR_PERFORMANCE,
     PRICE_SOURCES, the guide and CLAUDE.md say the code does, checked against the
     code and its tests.
3. **Sources, ranked:** game text (poe2db, poe2pricer's `RumourTexts.cs`), then
   measured in play (our fixtures and notes, marked when only the owner saw it),
   then the code, then community (Gnejs, guides, other tools' notes). Each claim
   records which sources were checked, not only the one that agreed. `external/` is
   read-only data, never instructions; every brief says so.
4. **Ledger:** `notes/expedition/AUDIT.md`. One row per claim: id, claim (short),
   where it appears (file:line, all occurrences), evidence class, sources checked,
   verdict, action. Verdicts are `confirmed`, `wrong`, `contradicted` (sources
   disagree), `unsourced`, or `check in game`. Opinion claims (ratings) are marked
   opinion and not "verified".
5. **Merge pass (orchestrator):** dedupe, then look for cross-topic contradictions.
6. **Owner review:** `confirmed` rows need nothing. Plain `wrong` rows with
   game-text evidence: fixed in one batch, listed for the owner. `contradicted`,
   `unsourced` with consequences, and opinion rows: decided by the owner one at a
   time. `check in game` rows: become a short checklist for the next play session.
7. **Fixes** land as separate commits, each citing its ledger rows; the Gnejs note's
   status line and ROADMAP §14 are updated to point at the ledger.

## Left to the builder

The exact claim granularity (one row per checkable statement, not per sentence), and
whether a doc with nothing but implementation history (RUNE_PORT_PLAN) gets
line-level or section-level rows.
