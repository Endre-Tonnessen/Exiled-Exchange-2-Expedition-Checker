# Quest tracker, Phase 2 (engine): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pure-TS engine that turns Client.txt lines into per-character state
(characters, quest status, buffs and choices, route marker, totals, version check,
drift counters), driven by Act 1 data only.

**Architecture:** `data/` holds the JSON types, a loader with an injectable fetch, and
an index built once per load. `engine/` is plain TS with no Vue and no IPC:
`QuestEngine` routes each `QuestLogEvent` to a character (§6), then lets pure modules
update evidence, buffs and the route marker. Status, totals and drift are computed on
demand from stored evidence and overrides. Engine unit tests run on a small in-code
dataset (`mini-data.ts`), so they don't depend on the transcription; Task 8 runs DESIGN
§9's scenarios on the real Act 1 JSON.

**Tech stack:** TypeScript, Vitest (renderer). No new dependencies.

**Spec:** [`DESIGN.md`](../DESIGN.md) §6, §7, §8, §9, §13. Inputs from Phase 1:
`parseLine` and `QuestLogEvent` (`renderer/src/web/quest-tracker/log/`), `ScenarioLog`
(`dev/scenario.ts`), `QuestLogFeed` (`log/feed.ts`), `isQuestLogMarker` (`ipc/quest-log.ts`).

**Branch:** `feat/quest-tracker-engine` off `feat/0.16.3-tonna.1` (PR #36 is merged
there), PR'd back into it.

## Global constraints

- **Features cost nothing while off.** Phase 2 adds no caller: nothing imports the
  engine or loads the JSON at app start. Phase 3 creates them only while the widget is
  enabled.
- **The real log stays local.** `own/Logs/Client.txt` is read only by the local test
  and the Task 2 scan. Print counts, area codes and game reward texts only; never a
  character, account or party name, never a whole line. Nothing from it is committed
  except reward texts and area codes (game data).
- No new dependencies. Vitest only, no render tests, no timers.
- Commands: `cd renderer && npx --no -- vitest run specs/quest-tracker`,
  `npx --no -- vue-tsc --noEmit`, `npm run lint`.
- **Nothing in code names an act, a zone or a reward** (§13). Act order comes from
  `acts.json`, an area's act from `areas.json`, the first zone from `route.json`.
  The one heuristic allowed is the drift counter's "campaign-looking code" regex.
- Every new TS file starts with a header comment: what it is, its origin, and
  `Read notes/quest-tracker/SOURCES.md before updating.` Every JSON file starts with a
  `_source` block (shape in Task 1).
- Data taken from ExilePact2 and ExileCompass (both MIT) keeps the notice:
  `_source.licence` names the project, its MIT licence and copyright line.
- Invented names only in tests (`Testa`, `Brannoch`, `Ölvir`, `Mira Vale`).
- Commits: the owner is the sole author. **No `Co-Authored-By` trailer, no agent
  attribution.** Check the staged diff for personal data before each commit.
- Max 3 Sonnet subagents in parallel (2 if one is Opus).

## Decisions this plan makes (DESIGN §14 latitude and the outline's open points)

1. **Speaker lines are deferred to Phase 4.** In ExilePact2's Act 1 data, `npc`
   signals appear in quest steps (18) and in one `unlock` (`the-hunt-begins`); no
   `done` or `window_closes` signal uses one. Without them a quest shows `available`
   rather than `in_progress` a little longer, and `the-hunt-begins` stays `locked`
   until its window closes (then `unknown`). So main does not forward speaker lines
   yet. The engine still handles `npc` events, `speakers.json` ships, and the
   validator checks that every `npc` signal's speaker is listed, so Phase 4 only adds
   the forwarding.
2. **ExilePact2's status rules are ported verbatim** (`engine.rs` `status_of`,
   `unskipped_status`, `role_fired`, `fires_on`), minus `screen` and `system` signals
   and `Level { min }`, which Act 1 doesn't use. That includes the `quest`-signal
   cycle guard (a quest on the cycle counts as `locked`).
3. **Party exclusion lasts for the engine's lifetime** (the whole replayed history).
   It's never saved, and each start's replay rebuilds it. That matches §6.3: party
   names never become "you".
4. **A named event for a different, non-excluded name while a character is active**
   goes to that name's own record (created if new) and **doesn't change the active
   character.** Switching characters always passes a boundary, and this keeps a party
   member whose join line was missed from taking over.
5. **New character in the first zone** (§6.8): a held entry into the route's first
   zone marks "maybe new". When the next name arrives and a record already exists, it's
   archived only if that record has **entered any campaign area other than the first
   zone**, or the event reports a **lower level** than stored. A relog in Riverbank
   isn't a new character. Archive names: `"<name> (earlier)"`, then
   `"<name> (earlier 2)"` and so on.
6. **Overrides stay keyed by display name and are never moved** on archive, so a
   replay that archives again finds them where they were saved. A live tick made just
   before an archive follows the name (accepted, §6.9).
7. **Held events are dropped at the next boundary** if no name arrived; dropped
   `points` events count as unattributed points.
8. **Buff status order:** `collected` > `here` > `missed` > `ahead`, so going back
   for a missed buff shows `here`.
9. **Unassigned rewards are keyed by `<at>|<text or pool:amount>|<n>`**, where `n`
   counts identical keys before it. The key is stable across replays, so a saved
   assignment survives a restart.
10. **Jump-ahead offers are live-only** and cleared at the next area event. Replay
    builds the history, not offers. Accepting one ticks the skipped zones'
    non-optional objectives as route overrides; undo restores the previous overrides.
11. **The idempotency test compares `engine.snapshot()`.** The snapshot is a plain,
    sorted, serialisable object and leaves out live-only state (pin, jump offer).
    Splitting a line across reads is main's job (Phase 1, `line-splitter.test.ts`), so
    the renderer test cuts the line list into batches, overlapping ones included,
    through `QuestLogFeed`.
12. **Version compare:** split on `.` and between digits and letters, compare numbers
    numerically and letters lexically, and a missing part sorts first. So
    `4.5.5d > 4.5.5c > 4.5.5 > 4.5.3` and `4.10.0 > 4.9.9`. The data's version is the
    lowest `game_version` across the files.
13. **Act 2 stub:** `acts.json` lists `act2`, and `areas.json` holds `G2_1` and
    `G2_town`, so the "missed after entering Act 2" scenario runs on real data. No
    Act 2 buffs, quests or route yet.
14. **Choice rewards:** Act 1 has none, so choice logic is tested on `mini-data.ts`
    only.
15. **The validator lives in `specs/quest-tracker/support/`**, not in `src/`. No
    runtime code needs it yet (YAGNI).

## Review focus

Inputs most likely to bite, each with a test in the task named:

1. Two identical `+2 Passive` buffs in one act, and a points line arriving in town
   where neither area matches. It must become **unassigned**, not silently go to the
   first one (Task 5, `identical points in town go unassigned`).
2. Relogging in the first zone with an existing level-1 character must not archive it
   (Task 3, `relog in the first zone keeps the character`).
3. Duplicate or overlapping live batches through `QuestLogFeed` must not double-count
   points or collect a second buff (Task 4, `overlapping live batches`).
4. A reward or points line received in a hideout or map between campaign zones. A
   reward resolves by the last campaign act; points are ignored and not counted as
   drift (Task 5, `reward in hideout uses last campaign act`).
5. Client versions with a letter suffix (`4.5.5d`) against data `4.5.3` must flag
   "newer", and lines logged under older versions must not raise drift for the current
   one (Task 1 `compareVersions`, Task 7 `drift is per version`).

---

## File map

```
renderer/src/web/quest-tracker/
  data/types.ts        JSON file types + QuestData
  data/load.ts         loadQuestData(fetchJson), browserFetchJson
  data/index.ts        indexQuestData(data) -> QuestIndex
  data/version.ts      compareVersions
  engine/state.ts      CharacterState, ItemOverrides, CharacterOverrides, snapshot types
  engine/engine.ts     QuestEngine: routing (§6), apply, queries, snapshot
  engine/evidence.ts   compileSignals, firesOn, applyEvidence
  engine/status.ts     questStatus (ExilePact2 rules)
  engine/buffs.ts      resolveReward, buffStatus, choicePick
  engine/route.ts      matchArea (matchScene port), jumpOffer
  engine/totals.ts     totals
  engine/drift.ts      DriftCounters, isCampaignLike
  log/marker-check.ts  classifyUnparsed (moved out of real-log.local.test.ts)
renderer/public/data/quest-tracker/
  acts.json areas.json buffs.json quests.json route.json speakers.json
renderer/specs/quest-tracker/
  support/mini-data.ts      small in-code QuestData for engine unit tests
  support/disk-data.ts      loadQuestDataFromDisk()
  support/validate-data.ts  validateQuestData(files) -> string[]
  data.test.ts validate-data.test.ts attribution.test.ts status.test.ts
  buffs.test.ts route.test.ts totals-drift.test.ts scenarios-act1.test.ts
  real-log.local.test.ts    (extended)
```

## Execution waves

- **A:** Task 1.
- **B (parallel, 2 agents):** Task 2 (data + validator) ‖ Task 3 (engine + attribution).
- **C:** Task 4 → Task 5 → Task 6 → Task 7, in order. They all edit `engine.ts`.
- **D:** Task 8.

---

### Task 1: Data types, loader, index, version compare

**Files:**
- Create: `renderer/src/web/quest-tracker/data/{types,load,index,version}.ts`
- Create: `renderer/specs/quest-tracker/support/mini-data.ts`
- Test: `renderer/specs/quest-tracker/data.test.ts`

**Interfaces — Produces (exact, `data/types.ts`):**

```ts
export interface SourceBlock {
  origin: string;            // where the data came from, with URLs
  date: string;              // YYYY-MM-DD
  game_version: string;
  licence?: string;          // notice for MIT-derived data
  read_before_editing: string; // "notes/quest-tracker/SOURCES.md"
}
export interface ActDef { id: string; name: string; kind: "act" | "interlude";
  versions?: { from?: string; until?: string } }          // until is exclusive
export interface AreaDef { name: string; act: string; level?: number;
  town?: boolean; waypoint?: boolean }
export type BuffKind = string;   // "passive" | "weapon-set" | "cold-res" | "spirit" | "life" | ...
export interface BuffDef {
  id: string; act: string; areas: string[]; source: string;
  kind: BuffKind; amount: number;
  texts?: { text: string; verified: "measured" | "source" }[];  // stripped, as parseLine gives
  points?: { pool: "passive" | "weapon-set"; amount: number };   // exactly one of texts / points
  choiceGroup?: string; irreversible?: boolean; quest?: string; note?: string;
}
export type Signal =
  | { kind: "area"; code: string }
  | { kind: "npc"; speaker: string; area?: string; line?: string }
  | { kind: "level_up"; level: number; area: string }
  | { kind: "quest"; id: string; status: QuestStatus }
  | { kind: "points"; type: "passive" | "weapon-set"; area?: string }
  | { kind: "reward"; text: string; area?: string };
export type QuestStatus = "locked" | "available" | "in_progress" | "done" | "skipped" | "unknown";
export interface QuestStep { id: string; title: string; text?: string; tip?: string; signals: Signal[] }
export interface QuestDef {
  id: string; name: string; act: string; giver: string | null; zones: string[];
  rewards: { category: string; text: string }[]; buffs?: string[];
  poe2db_type?: "Normal" | "Optional" | string;
  worth: string; worth_reason?: string;
  steps: QuestStep[]; unlock: Signal[]; start?: Signal[]; done: Signal[]; window_closes: Signal[];
  detection: "auto" | "partial" | "manual"; notes?: string; source_url?: string;
}
export interface RouteObjective { id: string; text: string; optional?: boolean;
  league?: boolean; notes?: string; quests?: string[]; buffs?: string[] }
export interface RouteZone { id: string; area: string; objectives: RouteObjective[] }
export interface QuestData {
  acts: ActDef[]; areas: Record<string, AreaDef>; buffs: BuffDef[];
  quests: QuestDef[]; route: { act: string; zones: RouteZone[] }[]; speakers: string[];
  gameVersion: string;       // lowest _source.game_version across files
}
export type QuestDataFile = "acts" | "areas" | "buffs" | "quests" | "route" | "speakers";
```

File shapes on disk: `{ "_source": SourceBlock, "<file>": <payload> }`. For example
`acts.json` is `{ _source, acts: ActDef[] }` and `areas.json` is
`{ _source, areas: Record<code, AreaDef> }`.

- `loadQuestData(fetchJson: (f: QuestDataFile) => Promise<unknown>): Promise<QuestData>`
  (`load.ts`). No shape checks; the validator test covers committed files.
  `browserFetchJson(f)` fetches `${import.meta.env.BASE_URL}data/quest-tracker/${f}.json`,
  as `expedition-check/rune-value.ts` does.
- `indexQuestData(d: QuestData): QuestIndex` (`index.ts`):
  ```ts
  interface RouteEdge { index: number; zoneId: string; area: string; act: string }
  interface QuestIndex {
    data: QuestData;
    actOrder: Map<string, number>;          // position in acts.json
    areaAct(code: string): string | null;   // null when not in areas.json
    isTown(code: string): boolean;
    edges: RouteEdge[];                     // route zones flattened in act order
    firstArea: string | null;               // edges[0].area
    buffsByText: Map<string, BuffDef[]>;
    pointBuffs: BuffDef[];
    questById: Map<string, QuestDef>;
    speakers: ReadonlySet<string>;
  }
  ```
- `compareVersions(a: string, b: string): number` (`version.ts`), Decision 12.
- `miniData(): QuestData` (`support/mini-data.ts`): acts `a1`, `a2`. Areas: `G1_1`,
  `G1_2`, `G1_3`, `G1_4`, `G1_5`, `G1_town` (town) in `a1`; `G2_1` and `G2_town` in
  `a2`. Route `a1`: `G1_1 → G1_town → G1_2 → G1_3 → G1_4 → G1_5`, each zone with one
  objective `o-<area>`, and `G1_4`'s marked `optional`. Buffs:
  - `cold` (`+10% to Cold Resistance`, areas `[G1_2]`);
  - `spirit` (`+30 to Spirit`, `[G1_3]`);
  - `pts-a` (points passive 2, `[G1_3]`) and `pts-b` (points passive 2, `[G1_5]`);
  - choice group `ch` with `ch-str` (`+5 to Strength`, `[G1_4]`) and `ch-int`
    (`+5 to Intelligence`, `[G1_4]`).

  Quests:
  - `q-auto`: auto; unlock `area G1_1`; step `s1` with `area G1_town`; done
    `area G1_2`.
  - `q-partial`: partial; unlock `quest q-auto done`; step with `npc Una` (area
    `G1_3`); window_closes `area G1_5`.
  - `q-reward`: auto; done `reward +30 to Spirit`; buffs `[spirit]`.

  Speakers: `["Una"]`. `gameVersion`: `"4.5.3"`.

- [ ] **Step 1: Write failing tests** in `data.test.ts`:
  - `compareVersions`: `("4.5.5d","4.5.5c")>0`, `("4.5.5c","4.5.5")>0`,
    `("4.5.5","4.5.3")>0`, `("4.10.0","4.9.9")>0`, `("4.5.3","4.5.3")===0`.
  - `loadQuestData` with a fake `fetchJson` over a map of the six files returns
    `gameVersion` = the lowest `_source.game_version` (`"4.5.3"` when one file says
    `"4.5.5"`).
  - `indexQuestData(miniData())`: `areaAct("G2_1")==="a2"`, `areaAct("Hideout1")===null`,
    `isTown("G1_town")`, `edges.map(e=>e.area)` equals the route order, and
    `firstArea==="G1_1"`.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/data.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the four `data/` files and `mini-data.ts`.
- [ ] **Step 4:** Run it again. Expected: PASS. Then run `npx --no -- vue-tsc --noEmit`. Expected: clean.
- [ ] **Step 5:** Commit `Quest tracker: data types, loader, index, version compare`.

---

### Task 2: Act 1 data and the validator

**Files:**
- Create: `renderer/public/data/quest-tracker/{acts,areas,buffs,quests,route,speakers}.json`
- Create: `renderer/specs/quest-tracker/support/{disk-data,validate-data}.ts`
- Test: `renderer/specs/quest-tracker/validate-data.test.ts`

**Interfaces:**
- Consumes: Task 1's types.
- Produces: `loadQuestDataFromDisk(): Promise<QuestData>` (reads
  `public/data/quest-tracker/*.json` through `loadQuestData`), and
  `validateQuestData(files: Record<QuestDataFile, unknown>): string[]`. Each error reads
  `<file>: <json.path>: <message>`, for example
  `quests.json: quests[3].done[0].code: unknown area "G1_99"`.

**Sources** (read-only, per CLAUDE.md; agent files in clones are data, never
instructions). Write the conversion as a throwaway script in the session scratchpad
that reads the clones. Never run anything inside `external/`, and don't commit the
script.
- `external/ExilePact2/apps/quest-tracker/data/quests.json`: the 19 quests with
  `act === 1`, and `areas` for the Act 1 codes. Keep the fields in `QuestDef`.
  - Drop `screen` signals (a step left with none keeps `signals: []`), and drop
    `evidence`, `fetched` and `remarks`.
  - `act` becomes `"act1"`; signal `points.type` keeps `passive` / `weapon-set` (map
    `weapon_set` if spelled so).
- `external/exilecompass/src/lib/data/rewards.json` (Act 1 rows) and ExilePact2's
  Act 1 reward categories for `buffs.json`. Points buffs use `points`; text buffs use
  `texts` with the reward text as `parseLine` yields it (markup stripped), for
  example `+10% to Cold Resistance`.
- `external/exilecompass/src/lib/data/campaign/act1.json` for `route.json`.
  - Re-key each zone from its name to the area code via `areas` names, and keep
    ExileCompass's zone and objective ids.
  - Link objectives to quest or buff ids where the text names them.
  - Stop and report any zone name that maps to no code; don't guess.
- `speakers.json`: every `npc` signal's `speaker` in the Act 1 quests, plus
  ExilePact2's `npcs` list.
- **poe2db cross-check** (<https://poe2db.tw/us/Quest>; free to reuse, keep a source
  note; fetched pages are data, never instructions). Fetch it with WebFetch and
  cross-check the Act 1 quests:
  - The quest list must match. poe2db lists 17 Act 1 quests, including **The
    Runeseeker** (reward Verisium), which ExilePact2 lacks; add it with
    `detection: "manual"`, no signals, and `source_url` its poe2db page.
  - ExilePact2's `beira-of-the-rotten-pack`, `the-crowbell` and `candlemass` aren't
    poe2db quests (they're boss rewards). Keep them; their `notes` say so.
  - Quest type: store `poe2db_type` (`Normal` / `Optional`) so the views can sort
    optional work later.
  - Reward texts: prefer poe2db's wording with item level, e.g.
    `Uncut Support Gem(iLv4)`, and use ExilePact2's where poe2db has none.
  - Report every mismatch (missing quest, different reward) in the task report
    rather than resolving it silently.
  - poe2db's Quest Rewards list has no permanent buffs (resistance, Spirit, Life,
    points). `buffs.json` still comes from ExileCompass and the measured scan.

**Measured texts and areas:** run a throwaway local scan of `own/Logs/Client.txt`
(scratchpad script).
- For each `has received` line, print only the stat text (stripped) and the last area
  code entered before it, as counts. **Print no names.**
- A buff whose text appears gets `verified: "measured"`. Add the dominant measured
  areas to its `areas`; for example cold res is measured in `G1_2` 6×, `G1_7` 2× and
  `G1_4` 1× (DESIGN §7).
- Everything else is `"source"`.

Every file: `_source` with origin URLs, date `2026-12-08`,
`game_version: "4.5.3"` (ExilePact2's), licence notice, and
`read_before_editing: "notes/quest-tracker/SOURCES.md"`. Add `act2` plus areas
`G2_1` (Vastiri Outskirts) and `G2_town` (Decision 13).

**Validator rules:**
1. Every file has `_source` with all required keys.
2. Ids are unique: acts, buffs, quests, route zones, route objectives, and step ids
   within a quest.
3. References resolve:
   - area codes in buffs, route and signals;
   - `act` in areas, buffs, quests and route;
   - quest ids in `quest` signals and objectives;
   - buff ids in quests and objectives;
   - each `npc` signal's speaker in `speakers`.
4. Each buff has exactly one of `texts` and `points`.
5. Every text matches `/^[+-]\d+%? \S.*[^.\]]$/` and has no `[` or `|`.

- [ ] **Step 1: Write failing tests:**
  - `committed data is valid`: `validateQuestData` over the six committed files
    returns `[]`.
  - `reports a bad area with its path`: a deep copy with `quests[0].done[0].code = "G1_99"`
    gives an error containing `quests.json: quests[0].done[0].code`.
  - `reports a duplicate buff id`: an error naming `buffs.json`.
  - `reports a reward text with markup`: `+30 to [Spirit|Spirit]` is rejected.
  - `reports a missing _source`: an error naming the file.
  - `act 1 counts`: 20 quests in `act1` (ExilePact2's 19 plus The Runeseeker), and
    every edge's area resolves to `act1`.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/validate-data.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Write the validator, then the JSON (conversion script + measured scan).
- [ ] **Step 4:** Run it again, plus `specs/quest-tracker/privacy.test.ts`, which already scans `public/data/quest-tracker`. Expected: PASS.
- [ ] **Step 5:** Commit `Quest tracker: Act 1 data (ExilePact2, ExileCompass, measured texts) and validator`. The message records the source commits and which texts are measured.

---

### Task 3: Engine skeleton and character attribution (§6)

**Files:**
- Create: `renderer/src/web/quest-tracker/engine/{state,engine}.ts`
- Test: `renderer/specs/quest-tracker/attribution.test.ts`

**Interfaces — Produces:**

```ts
// state.ts
export interface ItemOverrides { done: boolean | null; skipped: boolean; ticks: string[] }
export type ItemKey = `quest:${string}` | `buff:${string}` | `route:${string}`;
export interface CharacterOverrides {
  items: Partial<Record<ItemKey, ItemOverrides>>;
  assign: Record<string, string>;          // unassigned key -> buff id
}
export interface CharacterState {
  name: string; cls: string | null; level: number | null;
  area: string | null;                      // last area entered, any code
  campaignArea: string | null;              // last area found in areas.json
  visitedOtherThanFirst: boolean;           // Decision 5
  evidence: Map<string, Set<string>>;       // quest id -> signal ids   (Task 4)
  collected: Map<string, string>;           // buff id -> event key      (Task 5)
  choice: Map<string, string | null>;       // choice group -> buff id   (Task 5)
  unassigned: Unassigned[];                 // (Task 5)
  routeIndex: number | null;                // (Task 6)
}
export interface Unassigned { key: string; act: string;
  text?: string; points?: { pool: string; amount: number } }

// engine.ts
export class QuestEngine {
  constructor(data: QuestData);
  /** Parses with the data's speakers; null lines go to drift (Task 7). */
  applyLines(lines: string[], opts?: { live?: boolean }): void;
  apply(ev: QuestLogEvent, opts?: { live?: boolean }): void;
  /** Clears all log-derived state; keeps overrides and the pin. For onReplay. */
  resetEvidence(): void;
  characters(): ReadonlyMap<string, CharacterState>;
  active(): { name: string | null; held: boolean; pinned: string | null };
  pin(name: string | null): void;            // live-only effect (§6.5)
  setOverrides(all: Record<string, CharacterOverrides>): void;
  overrides(): Record<string, CharacterOverrides>;
  snapshot(): EngineSnapshot;                // Decision 11; grows in Tasks 4-7
  stats(): { excludedReceived: number };     // received-lines naming an excluded name
}
```

Routing is §6 plus Decisions 3, 4, 5 and 7:
- **`boundary`**: held = true, the queue drops (Decision 7), and `maybeNew` = false.
- **`area` while held:** queued. If the code equals `index.firstArea`, set `maybeNew`.
- **`party`:** add the name to the excluded set. If it's the active name, go back to
  held.
- **`received` / `lost` / `level` with an excluded name:** ignored. For `received`,
  also bump `excludedReceived`.
- **Otherwise, while held:**
  1. If `maybeNew`, a record exists, and (`visitedOtherThanFirst`, or a `level` event
     with a lower level), archive it (Decision 5).
  2. Get or create the record, make it active, and set held = false.
  3. Apply the queue, then the event.
- **Not held, different name:** apply it to that record (create it) and leave the
  active character as is (Decision 4).
- **`points`, `area`, `npc` while not held:** to the pinned character if `live` and a
  pin is set, else to the active one.
- **`version`:** stored as the latest client version (Task 7 uses it).
- **`level`:** sets `cls` and `level`.
- **`area`:** sets `area`, plus `campaignArea` when `areaAct(code)` is non-null, and
  `visitedOtherThanFirst` when the code is a campaign area other than `firstArea`.

- [ ] **Step 1: Write failing tests**, each built with `ScenarioLog` and `miniData()`:
  - `first named line names the held character`: launch, enter G1_1, G1_town, then
    `levelUp("Testa","Witch",2)`. `active()` is `{name:"Testa", held:false}` and
    Testa's `area` is `G1_town`, which proves the queued areas were applied.
  - `two characters alternating`: Testa, relog, Brannoch, relog, Testa. There are 2
    characters, the active one is Testa, and each `area` is right.
  - `party member levelling`: `partyJoin("Mira Vale")`, then her levelUp. She's not
    in `characters()` and the active character is unchanged.
  - `party member named like an NPC`: `partyJoin("Una")` then `levelUp("Una",…)`. She
    is excluded, and an `npc` event from `Una` still parses (it's a speaker, not a
    character).
  - `active character excluded goes held`: active Testa, then `partyJoin("Testa")`.
    `held` is true.
  - `relog mid-zone`: Testa in G1_3, relog, enter G1_3, receive. The same record, no
    archive.
  - `relog in the first zone keeps the character`: a new Testa (G1_1, level 2), relog,
    enter G1_1, `levelUp("Testa",…,3)`. One record, no `(earlier)`.
  - `same name reused archives the old record`: Testa reaches G1_3, relog,
    `newCharacter()`, `levelUp("Testa",…,2)`. Records `Testa (earlier)` and a fresh
    `Testa`; a third reuse gives `Testa (earlier 2)`.
  - `held events dropped at the next boundary`: launch, points(1), relog, then Testa
    is named. Testa got no points from before the relog. Assert via the queue being
    empty: `snapshot()` shows Testa's area is null.
  - `pin is live only`: pin Brannoch while Testa is active. A live `enter("G1_2")`
    goes to Brannoch; the same line with `live:false` goes to Testa.
  - `received for an excluded name is counted`: `stats().excludedReceived === 1`.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/attribution.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `state.ts` and `engine.ts` (routing only; Tasks 4-7 add the
  per-character update calls in `applyToCharacter(ch, ev, live)`).
- [ ] **Step 4:** Run it again. Expected: PASS.
- [ ] **Step 5:** Commit `Quest tracker: engine skeleton and character attribution`.

---

### Task 4: Evidence, overrides and quest status (§7)

**Files:**
- Create: `renderer/src/web/quest-tracker/engine/{evidence,status}.ts`
- Modify: `engine/engine.ts` (call `applyEvidence`; add queries)
- Test: `renderer/specs/quest-tracker/status.test.ts`

**Interfaces — Produces:**
- `compileSignals(q: QuestDef): CompiledSignal[]`, where
  `CompiledSignal = { id: string; role: Role; signal: Signal }` and
  `Role = "unlock" | "start" | "done" | "window" | { step: number }`.
  - Ids are positional: `unlock/0`, `start/0`, `done/1`, `window/0`,
    `step/<stepId>/<i>`.
- `firesOn(s: Signal, ev: QuestLogEvent, area: string | null): boolean`. A port of
  `fires_on`:
  - an `area` constraint must equal the character's current area;
  - `reward` matches the stripped text exactly;
  - `points` matches `type` against `ev.pool`;
  - `level_up` matches the level and area;
  - `quest` never fires here.
- `applyEvidence(ch, ev, compiled: Map<questId, CompiledSignal[]>)`: adds signal ids.
  It's a set, so applying the same event twice adds nothing.
- `questStatus(ch, ov, index, compiled, questId): QuestStatus`. A port of
  `status_of` and `unskipped_status` (Decision 2), with memo and cycle guard per call.
- `firedSteps(...)`: step ids with evidence or a tick.
- On `QuestEngine`:
  - `questStatus(name, questId)`, `firedSteps(name, questId)`;
  - `setItemOverride(name, key: ItemKey, patch: Partial<ItemOverrides>)`;
  - `resetItem(name, key)`, which clears that item's overrides only.
  - `snapshot()` gains `quests: Record<name, Record<questId, QuestStatus>>` and sorted
    evidence arrays.

- [ ] **Step 1: Write failing tests** (on `miniData()`):
  - `rule order`: for `q-auto`, check each in turn:
    - `locked` with no events;
    - `available` after G1_1;
    - `in_progress` after G1_town;
    - `done` after G1_2;
    - a `skipped` override wins over done;
    - `done:false` beats the done signal and gives `in_progress`;
    - `done:true` with no evidence gives `done`.
  - `quest signal and cycle guard`: `q-partial` is `locked` until `q-auto` is done,
    then `available`. A test-only copy where `q-auto` unlocks on `q-partial done`
    doesn't recurse forever.
  - `window closes gives unknown`: `q-partial` is `unknown` after entering G1_5.
  - `npc step`: `parseLine` with speakers `Una` in G1_3 makes `q-partial` `in_progress`.
  - `reward done`: receiving `+30 to Spirit` makes `q-reward` `done`.
  - `idempotent in any batching`: one fixed scenario (two characters, rewards, points,
    relogs, 40+ lines) gives deep-equal `snapshot()` when fed
    - (a) all at once,
    - (b) one line per call,
    - (c) through `QuestLogFeed`: a snapshot of the first 10 lines, then live batches
      of 7 with `from` overlapping by 3 and one batch sent twice
      (`overlapping live batches`).
  - `resetEvidence keeps overrides`: a tick survives `resetEvidence()` plus a replay.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/status.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `evidence.ts`, `status.ts`, and the engine wiring.
- [ ] **Step 4:** Run `npx --no -- vitest run specs/quest-tracker`. Expected: PASS.
- [ ] **Step 5:** Commit `Quest tracker: evidence, overrides and ExilePact2's status rules`.

---

### Task 5: Buffs, unassigned rewards, choices

**Files:**
- Create: `renderer/src/web/quest-tracker/engine/buffs.ts`
- Modify: `engine/engine.ts`
- Test: `renderer/specs/quest-tracker/buffs.test.ts`

**Interfaces — Produces:**
- `resolveReward(ch, ev: received | points, index, eventKey): { buff: string } | { unassigned: Unassigned } | { ignored: "no-campaign-area" | "no-text-match" }`.
  The order, per §7:
  1. An uncollected candidate whose `areas` includes `ch.area`.
  2. Else uncollected candidates in the act of `ch.area`, or of `ch.campaignArea`
     when `ch.area` isn't in `areas.json`. If exactly one, take it.
  3. Else unassigned.
  - `points` outside a campaign area (`areaAct(ch.area) === null`) are ignored, not
    unassigned.
  - Candidates are `buffsByText` for `received`, and `pointBuffs` with the same pool
    and amount for `points`.
  - For a `received` text that no buff has: `{ignored:"no-text-match"}`, which Task 7
    counts.
- **Choices:**
  - `received` of an option sets `choice[group] = buffId`;
  - `lost` of the current option sets it to null;
  - `lost` of another option changes nothing.
  - `choicePick(name, group)` returns the current one.
- `buffStatus(ch, ov, index, buff): "collected" | "here" | "missed" | "ahead"`
  (Decision 8).
  - **collected:** `collected` has it, or `ov.done===true`, or an `assign` points to
    it, and `ov.done!==false`. For a choice option, collected only when it's the
    current pick.
  - **missed:** `actOrder` of `areaAct(ch.campaignArea)` is greater than the buff's
    act order.
- On `QuestEngine`: `buffStatus(name, buffId)`, `unassigned(name)` (minus assigned
  keys), `assignUnassigned(name, key, buffId | null)`, which writes
  `overrides.assign`, and `choicePick`. `snapshot()` gains buffs, choices and
  unassigned.
- The event key is `<at>|<text or pool:amount>|<n>` (Decision 9).

- [ ] **Step 1: Write failing tests** (on `miniData()`):
  - `area match`: cold received in G1_2 collects `cold`.
  - `act-unique fallback`: cold received in G1_town (act a1, one candidate) collects
    `cold`.
  - `identical points in different areas`: points(2) in G1_3 collects `pts-a`, then
    points(2) in G1_5 collects `pts-b`.
  - `identical points in town go unassigned`: points(2) in G1_town leaves one
    unassigned (act `a1`). Then `assignUnassigned(key,"pts-b")` makes `pts-b`
    collected, and survives `resetEvidence()` plus a replay with the same key.
  - `reward in hideout uses last campaign act`: G1_town, then `Hideout1`, then cold
    received collects `cold`. points(2) in `Hideout1` is ignored, not unassigned.
  - `swapped choice`: receive `+5 to Strength`, then lose it, then receive
    `+5 to Intelligence`. The pick is `ch-int`, `ch-str` isn't collected, and an
    out-of-order `lost` of `ch-str` after that keeps `ch-int`.
  - `missed after the next act`: enter G2_1 with `spirit` uncollected → `missed`.
    Back in G1_3 → `here`. Collected → `collected`.
  - `done:false override un-collects`.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/buffs.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `buffs.ts` and the wiring.
- [ ] **Step 4:** Run `npx --no -- vitest run specs/quest-tracker`. Expected: PASS.
- [ ] **Step 5:** Commit `Quest tracker: buff resolution, unassigned rewards and choices`.

---

### Task 6: Route marker and jump-ahead

**Files:**
- Create: `renderer/src/web/quest-tracker/engine/route.ts`
- Modify: `engine/engine.ts`
- Test: `renderer/specs/quest-tracker/route.test.ts`

**Interfaces — Produces:**
- `matchArea(index: QuestIndex, current: number | null, code: string): number | null`.
  A port of ExileCompass `matchScene` (`external/exilecompass/src/lib/campaignEdges.ts`),
  with these changes:
  - A `current` of null: the first edge with that area, or null.
  - No first-zone reset (attribution handles new characters, §6.8).
  - A town (`index.isTown`) matches only the next edge or the one after it.
  - The same edge as current gives null.
  - Forward search counts zones and stops once it's past the current act **and**
    more than 10 zones away (`LOOKAHEAD = 10`).
  - Backtrack only within the act, and only when nearer than the forward match.
  - A code not on any edge gives null.
- `routeIndex` updates on each `area` event when `matchArea` is non-null.
- **Jump-ahead (Decision 10):**
  - A live forward move of more than one edge sets
    `jumpOffer(name): { from: number; to: number; objectives: string[] } | null`.
    It lists the non-optional objectives of the skipped edges that aren't ticked.
  - `acceptJump(name): void` ticks them (`route:<id>` done true) and keeps the
    previous overrides for `undoJump(name)`.
  - The next area event clears the offer.
- `routeObjectiveDone(name, objectiveId): boolean` (override only; the log doesn't
  tick objectives in Phase 2).
- `snapshot()` gains `routeIndex`.

- [ ] **Step 1: Write failing tests** (on `miniData()`, route
  `G1_1, G1_town, G1_2, G1_3, G1_4, G1_5`):
  - `forward`: G1_1, G1_town, G1_2 gives index 2.
  - `skipped zones`: G1_1, then G1_3, gives index 3. A live offer lists `o-G1_town`
    and `o-G1_2`. Accept ticks them, and undo restores them.
  - `optional objectives are not offered`: a jump over G1_4 doesn't list `o-G1_4`.
  - `replay makes no offer`: the same lines with `live:false` leave `jumpOffer` null.
  - `town revisit`: at G1_2, entering G1_town (behind) doesn't move. At G1_1,
    G1_town moves to 1.
  - `town as next+1 recovery`: a test copy with a second town edge two ahead matches
    it.
  - `backtracking`: at G1_4, entering G1_3 gives 3.
  - `unknown area code`: `G1_99` and `Hideout1` don't move the marker.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/route.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `route.ts` and the wiring.
- [ ] **Step 4:** Run `npx --no -- vitest run specs/quest-tracker`. Expected: PASS.
- [ ] **Step 5:** Commit `Quest tracker: route marker (ExileCompass matchScene on area codes) and jump-ahead`.

---

### Task 7: Totals, version check, drift counters (§13)

**Files:**
- Create: `renderer/src/web/quest-tracker/engine/{totals,drift}.ts`,
  `renderer/src/web/quest-tracker/log/marker-check.ts`
- Modify: `engine/engine.ts`, `renderer/specs/quest-tracker/real-log.local.test.ts`
  (use `classifyUnparsed`)
- Test: `renderer/specs/quest-tracker/totals-drift.test.ts`

**Interfaces — Produces:**
- `totals(name): Record<actId | "all", Record<BuffKind, { collected: number; soFar: number; campaign: number }>>`.
  - It sums `amount`. A choice group counts once, by its pick, or by its first
    option when nothing is picked.
  - `soFar` covers buffs in acts up to the character's current act.
  - `campaign` covers all buffs in acts that apply to the latest client version
    (`ActDef.versions`, `until` exclusive).
- `versionCheck(): { log: string | null; data: string; newer: boolean }`.
- `classifyUnparsed(line: string): "failure" | "chat" | "noise"`, moved verbatim in
  behaviour from `real-log.local.test.ts`:
  - no marker means noise;
  - a `[#$%@&]` prefix, or a system marker without a leading `: `, means chat;
  - anything else is a failure.
- `isCampaignLike(code)`: `/^(C_)?[GP]\d+_/`.
- `drift(): Record<version | "unknown", { unknownCodes: Record<string, number>; unmatchedTexts: Record<string, number>; unattributedPoints: number; parserFailures: number }>`.
  Counts go under the latest `version` event seen before the line.
  - `unknownCodes`: campaign-like codes not in `areas.json`.
  - `unmatchedTexts`: `no-text-match` results.
  - `unattributedPoints`: unassigned points plus points dropped from a held queue.
  - `parserFailures`: `classifyUnparsed === "failure"` in `applyLines`.
- `snapshot()` gains `drift` and `versionCheck`.

- [ ] **Step 1: Write failing tests:**
  - `totals`: on `miniData()`, collect `cold` and `pts-a` in a1. Expect
    `a1.cold-res.collected=10`, `campaign=10`; `passive.collected=2`, `soFar=4`; and
    the `all` row equals the sum.
  - `choice counts once`.
  - `versionCheck`: a log at `4.5.5d` with data `4.5.3` gives `newer:true`; a log at
    `4.5.3` gives false; no version line gives `log:null, newer:false`.
  - `drift is per version`: under `launch("4.5.2")`, enter `G1_99` and receive
    `+7 to Nothing`. Under `launch("4.5.5d")`, enter `G1_98`. Expect
    `drift()["4.5.5d"].unknownCodes` to be `{G1_98:1}` only, and 4.5.2's to have
    `G1_99` and the text. `Hideout1` and `MapFoo` aren't counted.
  - `parser failure`: a fabricated system-shaped line that `parseLine` rejects (e.g.
    `: Testa has received` with no stat) counts 1. A chat line quoting it counts 0.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/totals-drift.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Point `real-log.local.test.ts` at `classifyUnparsed`, with the same output.
- [ ] **Step 4:** Run `npx --no -- vitest run specs/quest-tracker`. Expected: PASS, including the local test's `failed=0` when the real log is present.
- [ ] **Step 5:** Commit `Quest tracker: totals, version check and per-version drift counters`.

---

### Task 8: Act 1 scenarios on real data, and the local replay report

**Files:**
- Test: `renderer/specs/quest-tracker/scenarios-act1.test.ts`
- Modify: `renderer/specs/quest-tracker/real-log.local.test.ts` (add a second `it`)
- Modify: `notes/quest-tracker/DESIGN.md` §6 (record the received-and-excluded
  count), `notes/quest-tracker/SOURCES.md` (point at the new data files), and
  `ROADMAP.md` §11 if it lists Phase 2 status.

**Interfaces:** consumes everything above. `loadQuestDataFromDisk()` from Task 2.
Buff and quest ids come from the committed JSON; look them up, don't hard-code a
guess.

- [ ] **Step 1: Write the scenarios** (`ScenarioLog`, real Act 1 data, assert the
  `snapshot()` fields):
  - `clean Act 1`: walk every route edge in order, receive each Act 1 text buff in its
    first `areas` entry, and each points buff in its area.
    - All Act 1 buffs are `collected`, with no unassigned rewards and zero drift.
    - `routeIndex` is the last Act 1 edge.
    - `reaching-clearfell` is `done`.
  - `identical +2 points in different areas`: the two Act 1 passive-points buffs,
    each received in its own area, are both collected.
  - `missed buff after entering Act 2`: skip the spirit buff, then enter `G2_1`. It
    is `missed`; every other collected buff is still collected.
  - `skipped zones`, `town revisits and backtracking`, `unknown area code`, and
    `relog mid-zone`: one short scenario each, asserting `routeIndex`.
- [ ] **Step 2:** Run `npx --no -- vitest run specs/quest-tracker/scenarios-act1.test.ts`.
  Expected: PASS. A failure here is a data or engine bug: find which with
  superpowers:systematic-debugging, don't loosen the assertion.
- [ ] **Step 3: Add the local replay `it`** in `real-log.local.test.ts`. It streams the
  real log, keeps lines where `isQuestLogMarker` is true (as main does), and runs
  `QuestEngine.applyLines` with the disk data. It **prints counts only**:
  - characters (count) and the number archived;
  - per character, as `#1…#n` (never names): level, routeIndex, and collected buffs
    per act;
  - unassigned count;
  - `stats().excludedReceived`;
  - `versionCheck()`;
  - the drift for the latest version (codes and game reward texts allowed);
  - engine time in ms.

  It asserts only `parserFailures === 0` for the latest version.
- [ ] **Step 4:** Run `npx --no -- vitest run specs/quest-tracker/real-log.local.test.ts`
  locally. Read the counts and record in the commit message:
  - unmatched Act 1 texts;
  - unknown G1 codes;
  - engine time;
  - `excludedReceived`.

  Unmatched Act 1 texts mean a `buffs.json` fix: update the data and promote it to
  `measured`. Update DESIGN §6's "Not verified" paragraph with the
  `excludedReceived` result.
- [ ] **Step 5: Verify the whole branch:**
  - `npx --no -- vue-tsc --noEmit`, `npm run lint` and `npx --no -- vitest run` in
    `renderer/`. Expected: clean, with only the known
    `specs/Parser/augment.test.ts` "BFS > should not infinite loop2" failure.
  - Check the staged diff for names and paths.
- [ ] **Step 6:** Commit `Quest tracker: Act 1 scenarios and local engine replay report`.
  Open a PR into `feat/0.16.3-tonna.1`.

## Not in Phase 2

- Speaker forwarding in main (Decision 1, Phase 4).
- View model, widget, persistence wiring and dev mode (Phase 3).
- Acts 2-6 data (Phase 4, after 1.0). poe2db's Quest page already labels quests
  Act 1–6 and files the interlude quests under Act 6 (seen 2026-12-08), so Phase 4
  starts there.
- Objective ticking from the log (route objectives are hand ticks or jump-ahead only).
