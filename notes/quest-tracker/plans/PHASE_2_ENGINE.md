# Quest tracker, Phase 2 (engine): outline

> Outline only. Expand into a full plan with superpowers:writing-plans when Phase 1 is
> merged, against the code Phase 1 actually produced.

**Goal:** A pure-TS engine that turns `QuestLogEvent`s into per-character state:
characters, buffs (collected / missed / here / ahead), choices, quest status, route
marker, totals, drift counters. It's driven by Act 1 data only.

**Spec:** [`DESIGN.md`](../DESIGN.md) §6, §7, §8, §9, §13. Phase 1's `parseLine`,
`ScenarioLog` and `QuestLogFeed` are the inputs.

**Folders:** `renderer/src/web/quest-tracker/engine/`,
`renderer/src/web/quest-tracker/data/` (types + loader),
`renderer/public/data/quest-tracker/` (JSON), and `renderer/specs/quest-tracker/`.

## Tasks (outline)

1. **Data schema, loader and Act 1 sample.**
   - TS types for `acts`, `areas`, `buffs`, `quests`, `route`, `speakers`, each with a
     `_source` block and `game_version`.
   - `loadQuestData(fetchJson)`, injectable so tests read from disk.
   - Act 1 JSON only: areas from the measured codes (`G1_*`), buffs from the measured
     texts plus ExileCompass `rewards.json`, quests from ExilePact2 Act 1, and the route
     re-keyed to area codes.
   - Header and `_source` everywhere.
2. **Validator (a Vitest test).**
   - Checks: references resolve, ids are unique, reward texts have the logged shape,
     and every file has `_source`.
   - Errors give the file and field path.
   - The privacy tripwire already covers `public/data/quest-tracker`.
3. **Character attribution (§6).**
   - Implements held / active, the first non-excluded name, party exclusion per
     session, the `G1_1`-while-held new character, and archiving as
     `"<name> (earlier)"`.
   - The pin is live-only.
   - Produces a `Map<name, CharacterState>` for the whole history.
   - Scenarios: two characters alternating, a party member levelling, a party member
     named like an NPC, relog mid-zone.
4. **Evidence, overrides and quest status (§7).**
   - Evidence is a set of positional signal ids. Overrides are `{ done, skipped, ticks }`.
   - Implements ExilePact2's six status rules, first match wins.
   - Idempotency test: the same scenario fed whole, line by line, and via
     `splitEvery(…, 7)` through the feed gives deep-equal state.
5. **Buffs and choices.**
   - Resolution order: area match → act-unique → unassigned. Then received/lost choice
     groups, unassigned one-click overrides, and missed / here / ahead.
   - Scenarios: clean Act 1, identical "+2 points" in different areas, a swapped choice
     reward, and a missed buff after entering Act 2. The Act 2 scenario needs one Act 2
     area in `areas.json`.
6. **Route marker and jump-ahead.**
   - ExileCompass `matchScene` rules on area codes. The act comes from `areas.json`,
     never from a prefix. Includes the town-as-next+1 recovery and the jump-ahead offer
     with undo.
   - Scenarios: skipped zones, town revisits and backtracking, an unknown area code.
7. **Totals, version check and drift counters (§13).**
   - Totals per act and overall.
   - The version check compares the log's latest `version` with the data's
     `game_version`.
   - Drift counters per client version: unknown campaign codes, unmatched reward texts,
     unattributed points, parser failures.
8. **Local replay report.**
   - Extends Phase 1's renderer local test to run the engine.
   - Prints counts only: characters, buffs per act, drift counters, timing. Never
     names.
   - Also counts received-names that are excluded (DESIGN §6's open question).

## Open for the Phase 2 plan

- **Speaker lines.**
  - If the Act 1 quest data needs `npc` signals, main's filter must forward
    allowlisted speaker lines.
  - Proposed: add `speakers: string[]` to `HostConfig.questTracker`, which the renderer
    fills from `speakers.json`. Main keeps a `Speaker: ` line when the speaker is in
    the set.
  - Decide from the Act 1 data; if no signal needs it, defer to Phase 4.
- How much of ExilePact2's status rules to port verbatim (§14).
