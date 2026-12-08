# exile-leveling
https://github.com/HeartofPhos/exile-leveling · analysed at d6951db (2026-12-08)
License: MIT → code and data reusable with the notice kept, after the owner agrees; but see below
Stack: TypeScript npm workspaces (`common/`, `seeding/`, `web/`); React 19 + Jotai + Vite; d3 for the tree

**Path of Exile 1 only.** No PoE2 content: PoE1 area ids (`1_1_1`, `1_1_town`),
10 acts (`common/data/routes/act-1..10.txt`), Labyrinth and Vaal gems, poewiki.net as
a source, PoE1 league numbers in recent commits. Only the approach transfers; the data
can't be used. ExileCompass vendors it for its PoE1 side only.

Scope: headline features only.

## In one paragraph

A PoE1 campaign levelling guide. A hand-written route script per act is compiled
against tables generated from game files and the wiki (areas, quests, gems) into a
checklist the player ticks off. It also imports Path of Building builds to plan gem
links and shows passive-tree changes. The web app has no log reading; auto-progress
comes from a separate companion app over a localhost websocket.

## Features

### Route script and compiler
- How they do it: each act is a text file of steps with inline tags (enter, waypoint,
  quest, kill, portal, …), hint sub-lines and `#ifdef` blocks for league-start variants
  (`common/data/routes/act-1.txt:1-30`; grammar in
  `common/src/route-processing/fragment/language.ts:1-50`). The compiler resolves every
  id against the data tables and reports unknown ids as route errors.
- How we do it today / what we lack: nothing comparable; upstream has only an XP
  tracker (`renderer/src/web/leveling/WidgetXpTracker.vue`).
- Proposed verdict: cross-ref ROADMAP §11 — take the approach (authored route checked
  against generated tables), not the data.
- Owner's verdict: Take the approach, on trial: data validated against generated tables (DESIGN §8). (2026-12-08)

### Generated game data (areas, quests, gems)
- How they do it: `seeding/src/seeding/{areas,quests,gems,characters}.ts` build JSON
  tables from game-file exports (via the separate `exile-export` tool) plus the wiki's
  Cargo API. Areas carry act, level, waypoint/town flags and connections; quests carry
  reward offers per class.
- How we do it today / what we lack: none.
- Proposed verdict: cross-ref ROADMAP §11 — schema ideas only. The pipeline assumes PoE1
  tables and wiki; retargeting it means rewriting the seeders.
- Owner's verdict: Schema ideas only (acts and areas tables). (2026-12-08)

### Auto-progress
- How they do it: the web app listens on a localhost websocket and treats each message
  as the current route step (`web/src/components/AutoProgress/index.tsx:1-60`). A
  separate app (not in this clone) reads the log and sends them.
- How we do it today / what we lack: upstream already reads `Client.txt`
  (`main/src/host-files/GameLogWatcher.ts`) and could feed steps directly.
- Proposed verdict: already-have for log reading; the "log event → route step" mapping
  goes to §11.
- Owner's verdict: Already have log reading; the quest tracker gets its own reader (DESIGN §5.1). (2026-12-08)

### Gem-link planner, PoB import, passive tree viewer
- How they do it: `web/src/state/pob/`, `common/src/route-processing/gems.ts`,
  `seeding/src/build-tree/`.
- Proposed verdict: skip — PoE1 mechanics, large.
- Owner's verdict: Skip. (2026-12-08)

## Patch updates and brittleness

Manual. A human re-runs the seeders with fresh game exports and commits the JSON; CI
only rebuilds the passive tree and deploys. Data is bundled at build time, so a
consumer gets nothing new without a release. On a patch, changed ids surface loudly as
route errors at compile time; stale data otherwise shows wrong or missing gems, not
crashes.

## Ideas worth stealing (not features)

- Route as plain text with inline tags, editable without code, plus an in-app editor.
- Validate authored data against generated tables, so a renamed zone is an error, not a
  silent gap.
- Keep generated data (regenerated each patch) apart from authored data (hand-kept).

## Not relevant to us

All PoE1 content: route, quests, gems, Labyrinth, passive tree, PoB gem links.
