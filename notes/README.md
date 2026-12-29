# Doc index

Every fork-owned doc, in one place. **Living** docs describe the repo as it is now and
must be updated in the same change that makes them untrue. **Record / reference** docs
are measurements, analyses or history: dated, not kept in step with the code, and
corrected only when a claim in them would mislead. Upstream's own docs (`docs/`,
`dataParser/README.md`, `AI_POLICY.md`) are not listed; this fork doesn't edit them
(`LOCAL_DIVERGENCE.md` row 5).

Add a new doc here when you create it, with its kind.

## Root and project-wide

| Doc | What it holds | Kind |
| --- | --- | --- |
| `CLAUDE.md` | Rules for every agent session: goal, `external/` policy, commands, conventions, branches | living |
| `ROADMAP.md` | What's planned but not built, status, owner decisions, what is ruled out; section numbers (§N) are stable | living |
| `LOCAL_DIVERGENCE.md` | Every change this fork makes to upstream's own files, with expiry condition and merge hazard; the sync procedure | living |
| `RELEASING.md` | How a release is built, checked and published | living |
| `DEVELOPING.md` | How the app is put together and developed (upstream's file, fork sections added) | living |
| `README.md` | The fork's front page: features, download, install | living |
| `guides/expedition-price-check.md` | Player guide: setting up and using the Expedition widget | living |
| `guides/quest-tracker.md` | Player guide: the campaign quest tracker | living |
| `notes/README.md` | This index | living |
| `notes/DEPENDENCIES.md` | Every npm package: why it's there, whether it ships, advisories. Read before adding, removing or bumping one | living |
| `notes/EXTERNAL_RESOURCES.md` | Outside data, binaries and tools that need updating over time, and where each procedure is | living |
| `notes/plans/2026-12-19-upstream-sync-1-0-104.md` | Plan for the v1.0.102-v1.0.104 sync, the new sync procedure and `release/1.0.104-tonna.1` | working paper (delete once merged) |
| `notes/specs/2026-12-16-stat-group-presets-design.md` | Design for ROADMAP §23: the three presets, mod-family and trade-API measurements, the preset file | working paper (merge into living docs once built) |
| `notes/plans/2026-12-29-add-once-widget.md` | Plan for ROADMAP §30: the Save fix, the add-once widget kind, the owner's in-game check | working paper (delete once built) |
| `notes/specs/2026-12-29-add-once-widget-design.md` | Design for ROADMAP §30: a widget kind that exists once and keeps its settings, the Save fix, spike results | working paper (merge into living docs once built) |
| `notes/specs/2026-12-29-rune-presets-design.md` | Design for ROADMAP §29: rune presets, the Rune ratings tab, data files, `#RateMyRunes` sharing | working paper (merge into living docs once built) |

## Expedition (`notes/expedition/`)

Start with `README.md` there.

| Doc | What it holds | Kind |
| --- | --- | --- |
| `README.md` | Entry point: the two features, reading order, the price-check constraint, facts that are easy to get wrong | living |
| `EXPEDITION_LEAGUE_MECHANIC.md` | How the in-game mechanic works, with the corrections measured in play | living |
| `EXPEDITION_CHECK.md` | The price check as built | living |
| `EXPEDITION_RUNE_TRACKING.md` | The rune layer: why it's shaped this way, what's built, what's open | living |
| `EXPEDITION_STRATEGY.md` | How to play the mechanic in patch 1.0: hard and easy setup, tablets, runes | living |
| `EXPEDITION_PRICE_SOURCES.md` | Plan for poe2scout as a second price source (not implemented) | reference |
| `EXPEDITION_OCR_PERFORMANCE.md` | The OCR timing analysis: measured numbers, ranked options, a dead end | reference |
| `AUDIT.md` | Evidence per game claim, open conflicts, owner decisions and the in-game check list | living |
| `FINDINGS.md` | Open Expedition bugs and risks, one line each | living |
| `DEBUG_VIEW.md` | Detail for ROADMAP §1: the in-app debug view | reference |
| `DETECTOR_BACKLOG.md` | Detail for ROADMAP §2, §3, §7: fixtures to add, tests to write, known defects | reference |
| `OCR_PERFORMANCE_OPTIONS.md` | Detail for ROADMAP §4: the open OCR speed-up options | reference |
| `ISLAND_RUMOURS.md` | Detail for ROADMAP §5: a second mechanic on the same pipeline | reference |
| `GAME_DATA_STALENESS.md` | Detail for ROADMAP §6: what a patch breaks, refresh sources, tripwires | reference |
| `TIER_FROM_IDENTITY.md` | Detail for ROADMAP §8: why tier need not be read from pixels | reference |
| `OCR_REFACTOR_FOLLOWUPS.md` | Detail for ROADMAP §18: follow-ups and the not-scheduled list | reference |
| `main/specs/fixtures/README.md` | Rune-detection fixtures: schema, how to add one, the measured scores and replay numbers | living |
| `renderer/public/data/expedition/README.md` | The two rune data files, how each refreshes | living |
| `renderer/scripts/doc-images/README.md` | The tool that renders the Expedition setup images | living |

## Quest tracker (`notes/quest-tracker/`)

| Doc | What it holds | Kind |
| --- | --- | --- |
| `DESIGN.md` | Original design; architecture (§5-§9, §13) still holds | living |
| `DESIGN_1_0.md` | Data and engine for PoE2 1.0; wins over `DESIGN.md` where they differ | living |
| `DESIGN_UI.md` | The one-screen UI | living |
| `DECISIONS.md` | Calls each build phase made, cited from code comments | record |
| `SOURCES.md` | Where the tracker's data comes from; refresh after a patch | living |
| `RESEARCH_1_0.md` | Research behind the 1.0 rework | record |
| `STATUS.md` | Detail for ROADMAP §11: prior art, what was built, status log | reference |

## Prior art (`notes/prior-art/`)

| Doc | What it holds | Kind |
| --- | --- | --- |
| `README.md` | Index of analysed third-party tools, licences, proposed and owner verdicts | living |
| `CANDIDATES.md` | Every feature, fix or idea taken from prior art, with pros and cons across tools | living |
| `<tool>.md` (12 files) | One analysis per tool in `external/`, written by the `analyze-prior-art` skill | record |

## Platform and upstream

| Doc | What it holds | Kind |
| --- | --- | --- |
| `notes/platform/TRIM_DEPENDENCIES.md` | Detail for ROADMAP §19: the dependency-trim outcome | reference |
| `notes/platform/LEAVING_ELECTRON.md` | Detail for ROADMAP §20: alternatives to Electron, the sidecar plan | reference |
| `notes/platform/WIDGET_DRAG.md` | Detail for ROADMAP §16: how the background drag is built | reference |
| `notes/upstream/UPSTREAM_ALIGNMENT.md` | Detail for ROADMAP §21: index files, which ledger rows could go | reference |
| `main/vendor/opencv/README.md` | The vendored OpenCV: what it is, how to update | living |

## Skills and notices

| Doc | What it holds | Kind |
| --- | --- | --- |
| `.claude/skills/analyze-prior-art/` | Procedure for analysing a clone in `external/` | living |
| `.claude/skills/run-app/` | How to launch the app in the DevVM | living |
| `.github/release-notes-template.md` | Template for release notes | living |
| `NOTICE.md` files under `main/specs/fixtures/images/external/` and `renderer/specs/fixtures/expedition/` | Licence and source of imported third-party fixtures | record |
