# Quest tracker, Phase 3 (widget): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The `quest-tracker` overlay widget. It has three switchable views (Compact / Buffs / Full
guide), a header with a character dropdown, settings via Edit, hotkeys, and a dev mode that
plays scenarios through a separate engine in browser mode. It also keeps expedition-check
to one copy.

**Architecture:** Everything with logic stays pure TS and is tested. `view/` turns
`QuestEngine` + `QuestIndex` + the selection and settings into a `QuestView` of plain rows.
`session.ts` owns one feed + engine, the saved overrides and the user actions. `dev/player.ts`
steps through a scenario's lines. The Vue files only display a `QuestView` and call session
methods. The widget component exists only while the widget exists ("add once", below), so
creating the session in `onMounted` and dropping it in `onUnmounted` makes "off" cost nothing.

**Tech stack:** Vue 3 (`<script setup>`), Tailwind, TypeScript, Vitest. No new dependencies.

**Spec:** [`DESIGN.md`](../DESIGN.md) §6.5, §6.7, §10, §11, §13. Inputs from Phase 2:
`QuestEngine` (`engine/engine.ts`), `indexQuestData` / `QuestIndex` (`data/index.ts`),
`loadQuestData` + `browserFetchJson` (`data/load.ts`), `ScenarioLog` (`dev/scenario.ts`),
`QuestLogFeed` (`log/feed.ts`), `QuestLogMessage` / `QuestLogStatus` (`ipc/quest-log.ts`).
Mockups: the local-only branch `spike/quest-mockups`, file
`renderer/src/web/quest-mockup/WidgetQuestMockup.vue`. Read it with `git show`; never
check it out, merge or push it.

**Branch:** `feat/quest-tracker-widget` off `feat/quest-tracker-engine` (PR #37, open).
PR it into `feat/0.16.3-tonna.1` after #37 merges (retarget if needed).

## Global constraints

- **Off means no cost** (owner, 2026-12-08). With no quest-tracker widget there is no data
  load, no feed, no engine, no `Host.onEvent` listener and no resync request.
- **No render tests** (DESIGN §2). Logic goes in pure TS and gets Vitest tests; Vue files
  are checked by `vue-tsc`, lint and the manual browser-mode check (Task 10).
- No new dependencies. No timers in pure code.
- Commands: `cd renderer && npx --no -- vitest run specs/quest-tracker`,
  `npx --no -- vue-tsc --noEmit`, `npm run lint`.
- **Nothing in code names an act, a zone or a reward** (§13). Labels come from the data
  (`acts.json` names, `areas.json` names, buff texts) or from i18n keyed by buff `kind`.
- English UI strings in `renderer/public/data/en/app_i18n.json`, block `"quest_tracker"`,
  used through `useI18nNs("quest_tracker")`.
- Every new TS/Vue file starts with a header comment: what it is, its origin, and
  `Read notes/quest-tracker/SOURCES.md before updating.`
- Upstream files get small additive hooks only, each recorded in `LOCAL_DIVERGENCE.md`
  row 11 in the same commit.
- Invented names only in tests (`Testa`, `Brannoch`, `Ölvir`, `Mira Vale`).
- Commits: the owner is the sole author. **No `Co-Authored-By` trailer, no agent
  attribution.** Check the staged diff for personal data before each commit.
- Max 3 Sonnet subagents in parallel (2 if one is Opus).

## Decisions this plan makes

1. **"Add once" (owner, 2026-12-09).** The widget is `instances: "multi"`, so it's created
   from the widget menu's "+" list like expedition-check. On mount, a copy that finds an
   older copy of the same type (lower `wmId`) removes itself, so only one ever exists.
   On = the widget exists, off = it's deleted. Main already uses that rule
   (`getConfigForHost`: `widgets.some(w => w.wmType === "quest-tracker")`), so it stays.
   Deleting the widget forgets hand ticks; log-derived state returns with the next
   replay. No config migration and no `configVersion` bump.
2. **Expedition-check gets the same one-copy rule (owner, 2026-12-09).** The helper is
   shared (`overlay/keep-one-copy.ts`, a fork file). An existing user's second
   expedition widget is removed at the next start, with its calibration; the oldest one
   stays.
3. **The session lives in the widget component**, not in a module-level store. Upstream
   mounts every widget with `v-show`, so the component exists exactly while the widget
   exists. Each window (overlay, browser tab) runs its own session (DESIGN §5.1).
4. **Saved in the widget config:** `overrides` (per character), `known` (character names,
   written after each replay, so Settings can list characters without an engine),
   `forgotten`, `selected`, the settings and the hotkeys. **Not saved:** evidence, the
   pin (§6.5, live only), the current view (starts at `defaultView`), the dev player.
5. **Settings edits reach the running session through the config.** Settings works on a
   clone and Save replaces the config. The widget watches its `overrides`; when they
   differ from what the session last saved, the session reloads them and asks for a
   resync. That's how "reset ticks" and "forget" from Settings take effect.
6. **Undo is one generic stack of override snapshots** (depth 20, per session, not saved).
   Undo restores the previous overrides and asks for a resync, because some actions
   (assigning a reward) change derived state in place and only a replay re-judges it.
   The engine's own `undoJump` isn't used.
7. **"Tick next"** ticks the first route objective, from the marker's zone onwards, that
   isn't done and passes the optional/league filters. It's the Compact view's "Next".
8. **Dev mode** is a second `QuestTrackerSession` whose resync replays the scenario
   player's visible lines, with empty overrides and a no-op save. The real session keeps
   running underneath; only the views switch source. Leaving dev mode is instant.
9. **Hidden characters:** names the engine excluded as party members (parked Phase 2
   finding: excluded records can still be in `characters()`) and forgotten names. They
   never appear in the dropdown and are never shown by default.
10. **An unassigned reward with no candidate buff isn't shown** (parked Phase 2 finding):
    there's nothing to pick.
11. **Overrides are always cloned** at the session boundary (JSON round trip), both into
    the engine and back into the config (parked Phase 2 finding: `setOverrides` and
    `overrides()` alias the engine's object).

## Review focus

1. **Settings Save while the widget runs:** reset or forget in Settings must take effect
   without a save→reload loop, and the session's own saves must not trigger a reload.
   Test in Task 4.
2. **The selected character is gone** (forgotten, excluded, or not in this log): the
   views fall back to the active character, then to an empty view, never a crash. Test in
   Task 1.
3. **A broken or missing data file in an installed build:** the widget shows a one-line
   error and nothing else breaks. Test in Task 4 (`createSession` rejects → error state).
4. **Lines arriving before the data has loaded:** nothing is lost, because the listener
   and the resync request start only after the engine exists. Test in Task 4.
5. **A duplicate copy, including an existing user's two expedition widgets:** the newer
   copy goes, the older keeps its config. Test in Task 9.

## File map

All paths under `renderer/` unless stated.

| File | Task | Role |
|---|---|---|
| `src/web/quest-tracker/engine/engine.ts` (modify) | 1 | add `excludedNames()` |
| `src/web/quest-tracker/view/types.ts` | 1 | `QuestView` and row types |
| `src/web/quest-tracker/view/header.ts` | 1 | shown character, header, dropdown, banner, totals |
| `src/web/quest-tracker/view/rows.ts` | 2 | buff acts, compact, route, quests, unassigned, jump |
| `src/web/quest-tracker/view/build.ts` | 2 | `buildView` |
| `src/web/quest-tracker/dev/scenarios.ts` | 3 | scenario library |
| `src/web/quest-tracker/dev/player.ts` | 3 | `ScenarioPlayer` |
| `src/web/quest-tracker/session.ts` | 4 | `QuestTrackerSession`, `createSession` |
| `src/web/quest-tracker/widget.ts` | 4 | `QuestTrackerWidget` type and defaults |
| `src/web/overlay/keep-one-copy.ts` | 5 | `isDuplicate`, `keepOneCopy` |
| `src/web/quest-tracker/WidgetQuestTracker.vue` | 5, 6, 8 | the widget |
| `src/web/quest-tracker/components/*.vue` | 6, 8 | header, views, dev strip |
| `src/web/quest-tracker/settings-quest-tracker.vue` | 7 | settings |
| `src/web/overlay/widget-registry.ts` (upstream) | 5 | register |
| `src/web/settings/SettingsWindow.vue` (upstream) | 7 | settings route |
| `src/web/Config.ts` (upstream) | 5 | hotkeys in `getConfigForHost` |
| `public/data/en/app_i18n.json` (upstream) | 5–8 | `quest_tracker` strings |
| `src/web/expedition-check/WidgetExpedition.vue` | 9 | one copy |
| `specs/quest-tracker/{view,player,session}.test.ts`, `specs/overlay/keep-one-copy.test.ts` | 1–4, 9 | tests |
| `LOCAL_DIVERGENCE.md`, `ROADMAP.md`, `notes/quest-tracker/DESIGN.md` | 5, 7, 10 | docs |

## Execution waves

- Wave 1 (parallel): Tasks 1, 3, 4.
- Wave 2 (parallel): Tasks 2, 5.
- Wave 3 (parallel): Tasks 6, 7, 9.
- Wave 4: Task 8, then Task 10 (controller, with the owner).

---

### Task 1: View types, header, dropdown, banner, totals

**Files:**
- Modify: `src/web/quest-tracker/engine/engine.ts`
- Create: `src/web/quest-tracker/view/types.ts`, `src/web/quest-tracker/view/header.ts`
- Test: `specs/quest-tracker/view-header.test.ts` (on `support/mini-data.ts`)

**Interfaces:**
- Consumes: `QuestEngine` (`characters()`, `active()`, `totals(name)`, `versionCheck()`),
  `QuestIndex` (`data.acts`, `data.areas`, `areaAct`).
- Produces (in `view/types.ts`; Task 2 adds the row types to the same file):

```ts
export type ViewId = "compact" | "buffs" | "guide";
export interface ViewSettings { showOptional: boolean; showLeague: boolean; collapseFinished: boolean }
export interface ViewInput { selected: string | null; forgotten: readonly string[]; settings: ViewSettings }
export interface CharacterOption { name: string; active: boolean; pinned: boolean }
export interface HeaderVm {
  name: string | null; unsure: boolean; pinned: boolean; cls: string | null;
  act: string | null;   // acts.json display name of the character's campaign area
  zone: string | null;  // areas.json name of campaignArea
  level: number | null; zoneLevel: number | null; underLevel: boolean;
}
export interface TotalChip { kind: string; collected: number; soFar: number; campaign: number }
export type Confirm = "log" | "hand" | null;
```

- Produces (in `view/header.ts`):
  - `shownCharacter(engine, input): string | null`
  - `characterOptions(engine, input): CharacterOption[]`
  - `buildHeader(engine, index, name: string | null): HeaderVm`
  - `versionBanner(engine): { log: string; data: string } | null`
  - `totalChips(engine, name: string): TotalChip[]` (overall `all` row, kinds in
    `buffs.json` order, kinds with `campaign === 0` left out)
- Produces (engine): `excludedNames(): ReadonlySet<string>`.

- [ ] **Step 1: Write the failing tests**

  Build engines with `ScenarioLog` on `mini-data.ts`. Tests and assertions:
  - `shownCharacter` returns `input.selected` when it's a known, visible name; the active
    name when `selected` is null, forgotten, excluded or unknown; null with no characters.
  - `characterOptions` leaves out a party member who also has a record (scenario:
    `Brannoch` levels up, then `partyJoin("Brannoch")`) and forgotten names; sorted by
    name; `active`/`pinned` flags set from `engine.active()`.
  - `buildHeader`: `unsure` is true while held with no pin (after `relog()` and before a
    named line), false when pinned. `underLevel` is true for level 2 in an area whose
    `level` is 5, false when equal, false when either is unknown. `act` and `zone` are the
    data's display names.
  - `versionBanner` is null with no version line or an older one, and returns both
    versions after `launch("99.0.0")` against older data.
  - `totalChips` drops kinds with no campaign total and matches `engine.totals(name).all`.
  - `excludedNames()` contains a name after its `partyJoin`.

- [ ] **Step 2: Run them to see them fail**

  Run: `cd renderer && npx --no -- vitest run specs/quest-tracker/view-header.test.ts`
  Expected: FAIL (modules don't exist).

- [ ] **Step 3: Implement** `excludedNames()` (returns the engine's `excluded` set) and the
  five functions above. Header fields come from the shown character's
  `CharacterState`; with `name === null` every field is null/false.

- [ ] **Step 4: Run the tests; expect PASS.** Also run the whole quest-tracker suite once.

- [ ] **Step 5: Commit** `Quest tracker: view model header, dropdown, banner and totals`.

---

### Task 2: View rows and `buildView`

**Files:**
- Modify: `src/web/quest-tracker/view/types.ts`
- Create: `src/web/quest-tracker/view/rows.ts`, `src/web/quest-tracker/view/build.ts`
- Test: `specs/quest-tracker/view-rows.test.ts` (mini data), and one real-data case in
  `specs/quest-tracker/scenarios-act1.test.ts`

**Interfaces:**
- Consumes: Task 1's types and functions; `QuestEngine` (`buffStatus`, `questStatus`,
  `unassigned`, `routeObjectiveDone`, `jumpOffer`, `overrides`, `characters`),
  `QuestIndex.edges`.
- Produces (types):

```ts
export interface BuffRow {
  id: string; text: string | null; kind: string; amount: number; // text null → "+<amount> <kind label>"
  where: string; source: string; status: BuffStatus; confirm: Confirm;
  choice: boolean; goBack: string | null; // missed: areas.json name of areas[0]
}
export interface BuffActVm { id: string; name: string; collected: number; total: number; missed: number; finished: boolean; rows: BuffRow[] }
export interface ObjectiveRow { id: string; text: string; done: boolean; optional: boolean; league: boolean; buffs: BuffRow[] }
export interface RouteZoneVm { id: string; area: string; name: string; level: number | null; state: "done" | "here" | "ahead"; objectives: ObjectiveRow[] }
export interface QuestRow { id: string; name: string; status: QuestStatus; worth: string; worthReason: string | null; confirm: Confirm }
export interface UnassignedVm { key: string; act: string; text: string | null; points: { pool: string; amount: number } | null; candidates: BuffRow[] }
export interface CompactVm { next: (ObjectiveRow & { zone: string }) | null; missed: BuffRow[]; coming: BuffRow | null }
export interface QuestView {
  character: string | null; header: HeaderVm; characters: CharacterOption[];
  banner: { log: string; data: string } | null; totals: TotalChip[];
  compact: CompactVm; buffActs: BuffActVm[];
  route: { act: string | null; zones: RouteZoneVm[] }; quests: QuestRow[];
  unassigned: UnassignedVm[]; jump: { count: number } | null;
}
```

- Produces (functions): `buildView(engine: QuestEngine, index: QuestIndex, input: ViewInput): QuestView`,
  and in `rows.ts`: `buffConfirm(engine, name, buffId): Confirm`,
  `nextObjective(engine, index, name, settings): CompactVm["next"]`.

- [ ] **Step 1: Write the failing tests.** On mini data unless stated:
  - `buffConfirm`: `"log"` after a matching `receive`; `"hand"` after
    `setItemOverride(name, "buff:<id>", { done: true })`; `"hand"` after
    `assignUnassigned`; null when uncollected.
  - Quest `confirm`: `"hand"` for a done override, `"log"` when a `done` signal fired.
  - `buffActs`: one entry per act that has buffs, in `acts.json` order; `missed` counts
    `missed` rows; `finished` is true only when `collected === total`; a missed row's
    `goBack` is the name of the buff's first area.
  - `route`: shows the zones of the marker's act (the first route act before any area
    event); the marker zone is `here`, earlier zones `done`, later `ahead`; optional
    objectives are left out unless `showOptional`, league ones unless `showLeague`.
  - `nextObjective`: the first objective from the marker zone on that isn't done and
    passes the filters; it moves on after `setItemOverride(name, "route:<id>", { done: true })`;
    null at the end of the route.
  - `compact.missed` lists the missed rows; `compact.coming` is the first `ahead` buff in
    route order.
  - `quests`: the marker act's quests in `quests.json` order with their statuses.
  - `unassigned`: an entry with no candidate is left out; candidates are uncollected buffs
    of that act whose text equals the reward text, or whose `points` pool and amount match.
  - `jump`: `{ count }` while `jumpOffer` is set, else null.
  - Empty engine: `buildView` returns `character: null` and empty lists.
  - Real data (`scenarios-act1.test.ts`): after the "clean Act 1" scenario,
    `buildView(...).buffActs[0]` has `collected === total` and no `missed`.

- [ ] **Step 2: Run them to see them fail.**
  Run: `cd renderer && npx --no -- vitest run specs/quest-tracker/view-rows.test.ts`

- [ ] **Step 3: Implement.** `buildView` calls `shownCharacter` once and passes the name
  to every builder. Route edges and marker come from `index.edges` and
  `CharacterState.routeIndex`.

- [ ] **Step 4: Run the quest-tracker suite; expect PASS.**

- [ ] **Step 5: Commit** `Quest tracker: view rows and buildView`.

---

### Task 3: Dev scenario library and player

**Files:**
- Create: `src/web/quest-tracker/dev/scenarios.ts`, `src/web/quest-tracker/dev/player.ts`
- Test: `specs/quest-tracker/player.test.ts`

**Interfaces:**
- Consumes: `ScenarioLog`, `QuestData`, `parseLine`, `QuestLogEvent`.
- Produces:

```ts
export interface DevScenario { id: string; title: string; build(data: QuestData): string[] }
export const DEV_SCENARIOS: DevScenario[];
export class ScenarioPlayer {
  constructor(lines: string[], speakers: ReadonlySet<string>);
  readonly total: number;      // lines that parse to an event
  readonly pos: number;        // events shown, 0..total
  step(): void; back(): void; toEnd(): void; reset(): void;
  visibleLines(): string[];    // every line up to and including the pos-th event line
  recentEvents(n: number): QuestLogEvent[]; // last n events up to pos, oldest first
}
```

- **Scenarios** (ids and titles fixed; ids from the data, never hard-coded buffs or
  zones, as `scenarios-act1.test.ts` does): `clean-act1` "Clean Act 1",
  `two-characters` "Two characters alternating", `party-member` "A party member
  levelling", `relog` "Relog mid-zone", `unknown-code` "Unknown area code",
  `missed-buff` "Missed buff after entering Act 2", `same-points` "Identical +2 points in
  different areas". Names: `Testa`, `Brannoch`, `Mira Vale`.

- [ ] **Step 1: Write the failing tests.**
  - Every scenario builds on the real data (`loadQuestDataFromDisk`) and yields lines
    that parse to at least one event; ids are unique.
  - Player: starts at `pos 0` with `visibleLines()` holding only the lines before the
    first event; `step` at `total` stays; `back` at 0 stays; `toEnd` gives
    `visibleLines()` equal to the input; `recentEvents(3)` after 5 steps returns events
    3–5.
  - Replaying `visibleLines()` into a fresh engine after `toEnd()` gives the same
    `snapshot()` as replaying the whole scenario.

- [ ] **Step 2: Run them to see them fail.**
  Run: `cd renderer && npx --no -- vitest run specs/quest-tracker/player.test.ts`

- [ ] **Step 3: Implement.** Player positions are indexes into the lines that parse;
  noise and chat lines travel with the next event line.

- [ ] **Step 4: Run; expect PASS.**

- [ ] **Step 5: Commit** `Quest tracker: dev scenario library and player`.

---

### Task 4: Session and widget config type

**Files:**
- Create: `src/web/quest-tracker/session.ts`, `src/web/quest-tracker/widget.ts`
- Test: `specs/quest-tracker/session.test.ts`

**Interfaces:**
- Consumes: `QuestEngine`, `indexQuestData`, `QuestLogFeed`, `loadQuestData`,
  `QuestLogMessage`, `QuestLogStatus`, `CharacterOverrides`, `ItemKey`.
- Produces (`widget.ts`):

```ts
export interface QuestTrackerWidget extends Widget {
  anchor: Anchor;
  defaultView: ViewId; guideTab: "route" | "quests" | "buffs";
  showOptional: boolean; showLeague: boolean; collapseFinished: boolean;
  cycleViewKey: string | null; tickNextKey: string | null; undoKey: string | null;
  selected: string | null; known: string[]; forgotten: string[];
  overrides: Record<string, CharacterOverrides>;
  dev: boolean;
}
export function fillDefaults(w: QuestTrackerWidget): void; // sets each undefined field
```

  Defaults: `defaultView "compact"`, `guideTab "route"`, `showOptional true`,
  `showLeague false`, `collapseFinished true`, keys null, `selected null`, empty
  `known`/`forgotten`/`overrides`, `dev false`, `anchor { pos: "tl", x: 5, y: 10 }`.
- Produces (`session.ts`):

```ts
export interface SessionDeps {
  data: QuestData;
  overrides: Record<string, CharacterOverrides>;  // cloned on the way in
  requestResync: () => void;
  save: (s: { overrides: Record<string, CharacterOverrides>; known: string[] }) => void;
  onChange: () => void;                            // bump the view
}
export class QuestTrackerSession {
  constructor(deps: SessionDeps, clientId: string);
  readonly engine: QuestEngine; readonly index: QuestIndex;
  status: QuestLogStatus;
  start(): void;                       // feed.start() → requestResync
  handle(msg: QuestLogMessage): void;  // through QuestLogFeed
  replay(lines: string[]): void;       // resetEvidence + applyLines, save known, onChange
  externalOverrides(o: Record<string, CharacterOverrides>): void; // Decision 5
  tickObjective(name: string, id: string): void;   // toggles route:<id> done
  toggleQuestDone(name: string, id: string): void; // done true ↔ null
  assign(name: string, key: string, buffId: string | null): void;
  acceptJump(name: string): void;
  pin(name: string | null): void;
  undo(): boolean;                                  // false when the stack is empty
}
export function createSession(
  fetchJson: (f: QuestDataFile) => Promise<unknown>,
  deps: Omit<SessionDeps, "data">, clientId: string,
): Promise<QuestTrackerSession>;
```

  Every action: push a clone of `engine.overrides()` onto the undo stack (max 20), apply,
  `save` a clone, `onChange`. `undo`: `setOverrides(pop)`, save, `requestResync`.
  `externalOverrides(o)`: ignore when `JSON.stringify(o)` equals the last saved string;
  else `setOverrides(clone)`, clear the undo stack, `requestResync`.

- [ ] **Step 1: Write the failing tests** (mini data through a fake `fetchJson`; lines from
  `ScenarioLog`; messages built as `QuestLogMessage` objects):
  - No resync is requested before `start()`; `start()` requests exactly one.
  - Saved overrides passed in are applied before the first replay (a saved
    `assign` for a key in the replayed lines shows the buff `collected`), and mutating
    the object passed in afterwards doesn't change the engine.
  - A `live` message handled before any snapshot is dropped, and the next snapshot
    contains it (feed behaviour; assert no `onChange` from the live message).
  - `tickObjective` twice returns to not done; each call `save`s a clone that is not
    `engine.overrides()` itself.
  - `undo` after `assign` restores the overrides and requests a resync; `undo` on an
    empty stack returns false.
  - `externalOverrides` with the session's own last save does nothing; with a different
    object it requests a resync and the next replay uses the new overrides.
  - `replay` saves `known` as the engine's character names minus `excludedNames()`.
  - `createSession` rejects when a data file fetch rejects.

- [ ] **Step 2: Run them to see them fail.**
  Run: `cd renderer && npx --no -- vitest run specs/quest-tracker/session.test.ts`

- [ ] **Step 3: Implement** `widget.ts` and `session.ts` (types-only import of `Widget` and
  `Anchor` from `@/web/overlay/widgets`).

- [ ] **Step 4: Run the quest-tracker suite; expect PASS.**

- [ ] **Step 5: Commit** `Quest tracker: session (feed, engine, overrides, undo) and widget config`.

---

### Task 5: One-copy helper, widget shell and upstream hooks

**Files:**
- Create: `src/web/overlay/keep-one-copy.ts`, `src/web/quest-tracker/WidgetQuestTracker.vue`
- Modify (upstream, additive): `src/web/overlay/widget-registry.ts`, `src/web/Config.ts`
  (`getConfigForHost` widget loop), `public/data/en/app_i18n.json`
- Modify: `LOCAL_DIVERGENCE.md` row 11
- Test: `specs/overlay/keep-one-copy.test.ts`

**Interfaces:**
- Consumes: Task 4's `createSession`, `QuestTrackerWidget`, `fillDefaults`; Task 2's
  `buildView`; `Host` (`@/web/background/IPC`), `pushHostConfig` (`@/web/Config`),
  `WidgetManager` (`inject("wm")`), `Widget.vue`.
- Produces:
  - `isDuplicate(widgets: readonly Widget[], self: Widget): boolean` — true when another
    widget of the same `wmType` has a lower `wmId`.
  - `keepOneCopy(self: Widget, wm: WidgetManager): boolean` — on a duplicate, calls
    `wm.remove(self.wmId)` on the next tick and returns false.
  - Hotkey targets `quest-tracker:cycle-view`, `quest-tracker:tick-next`,
    `quest-tracker:undo` (`trigger-event`, `keepModKeys: true`, only for non-null keys).
  - The component's reactive `view: Ref<QuestView | null>`, `viewId: Ref<ViewId>`,
    `session` (shallow), `error: Ref<string | null>`, used by Tasks 6 and 8.

- [ ] **Step 1: Write the failing test** `keep-one-copy.test.ts`: `isDuplicate` is false
  for the only copy, false for the lowest `wmId`, true for a higher one, and ignores
  other types.

- [ ] **Step 2: Run it to see it fail; implement `keep-one-copy.ts`; run it to see it pass.**

- [ ] **Step 3: Write `WidgetQuestTracker.vue`** with
  `widget: { type: "quest-tracker", instances: "multi", trNameKey: "quest_tracker.name" }`.
  Setup, in order:
  - `keepOneCopy`; stop if false.
  - On `uninitialized`: `fillDefaults`, `wm.show`, `pushHostConfig()` (main starts
    reading). Always `fillDefaults` (fields added later) and clear `wmFlags`.
  - `onMounted`: `createSession(browserFetchJson, …, crypto.randomUUID())`; only then
    `Host.onEvent("MAIN->CLIENT::quest-log", s.handle)` and
    `Host.onEvent("MAIN->CLIENT::widget-action", …)` for the three targets, then
    `s.start()`. `requestResync` sends `CLIENT->MAIN::quest-log-resync` with the
    client id. `save` writes `config.overrides` and `config.known`. `onChange`
    rebuilds `view` with `buildView`. On rejection set `error`.
  - Watch `() => props.config.overrides` → `session.externalOverrides`.
  - `onUnmounted`: abort both listeners, drop the session, `pushHostConfig()` (main
    stops reading once the widget is gone).
  - Template for now: `<Widget :config move-handles="corners" :inline-edit="false">`
    around a `widget-default-style` box showing `error` or the character name.
    Task 6 replaces the body.

- [ ] **Step 4: Register it** in `widget-registry.ts` (import + push, as
  `WidgetExpedition`); add the `quest-tracker` case to `getConfigForHost`'s widget loop;
  add `quest_tracker.name` ("Quest tracker") and `quest_tracker.load_error` to
  `app_i18n.json`; extend `LOCAL_DIVERGENCE.md` row 11 with `widget-registry.ts`, the
  `Config.ts` hotkeys case and `app_i18n.json`.

- [ ] **Step 5: Verify.** `vue-tsc --noEmit`, `npm run lint`, the quest-tracker suite and
  `specs/overlay`. All pass.

- [ ] **Step 6: Commit** `Quest tracker: widget shell, one-copy rule, registration and hotkeys`.

---

### Task 6: Header and the three views

**Files:**
- Create: `src/web/quest-tracker/components/QtHeader.vue`, `QtCompact.vue`,
  `QtBuffs.vue`, `QtGuide.vue`, `QtTotals.vue`
- Modify: `WidgetQuestTracker.vue`, `app_i18n.json`

**Interfaces:**
- Consumes: `QuestView` and its row types (Tasks 1–2), the session's actions (Task 4),
  the component refs from Task 5.
- Produces: components taking `view: QuestView` (and `settings` where filtered) and
  emitting `select(name)`, `pin(name | null)`, `tick(objectiveId)`,
  `toggleQuest(questId)`, `assign(key, buffId)`, `acceptJump()`, `undo()`,
  `setView(id)`, `setTab(tab)`. The widget wires emits to the session with
  `view.character` as the name.

- [ ] **Step 1: Port the spike's layout** (`git show spike/quest-mockups:renderer/src/web/quest-mockup/WidgetQuestMockup.vue`),
  width `23rem`, its Tailwind classes, icons (✔ ✘ 📍 ○) and colours
  (`collected` green-400, `missed` red-400, `here` yellow-300, `ahead` gray-400):
  - **Header:** `<select>` of `view.characters` (an "unsure" marker `?` while
    `header.unsure`, a pin toggle), class, act · zone, level in red-400 when
    `underLevel` with "/ zone N", and the three-button view switch. The version banner
    sits under it when `view.banner` is set.
  - **Compact:** Next (with its buffs), totals chips, the missed banner, coming-up.
  - **Buffs:** totals chips; collapsible acts, open by default unless
    `collapseFinished && finished` (open state is local to the component, keyed by
    act id); rows with `log`/`hand` badges and `goBack` as "still reachable: <zone>";
    the unassigned block with one button per candidate.
  - **Guide:** tabs Route / Quests / Buffs (Buffs reuses `QtBuffs`); route objectives
    as checkboxes emitting `tick`; quests with a worth badge and a done checkbox; status
    `unknown` shows "unknown, tick it by hand". The jump offer shows "Tick N skipped
    steps?" with Yes / Undo.
- [ ] **Step 2: Strings** in `quest_tracker` (view names, tabs, labels, one
  `kind.<kind>` entry per kind in `buffs.json`, falling back to the kind id in code).
- [ ] **Step 3: Verify** `vue-tsc`, lint, the quest-tracker suite.
- [ ] **Step 4: Commit** `Quest tracker: header and the Compact, Buffs and Full guide views`.

---

### Task 7: Settings

**Files:**
- Create: `src/web/quest-tracker/settings-quest-tracker.vue`
- Modify (upstream, additive): `src/web/settings/SettingsWindow.vue` (import and
  `case "quest-tracker": return [[SettingsQuestTracker]];`), `app_i18n.json`
- Modify: `LOCAL_DIVERGENCE.md` row 11

**Interfaces:**
- Consumes: `QuestTrackerWidget`; `configProp`, `configModelValue`, `_configModelValue`
  (`settings/utils`); `HotkeysGeneric` + `HotkeySchema`; `UiCheckbox`.
- Produces: the settings page, `name: "quest_tracker.name"`.

- [ ] **Step 1: Write the page** following `expedition-check/settings-expedition.vue`:
  - default view (radio: Compact / Buffs / Full guide);
  - checkboxes: show optional, show league, collapse finished acts, dev mode;
  - `HotkeysGeneric` with `cycleViewKey`, `tickNextKey`, `undoKey`;
  - one row per `configWidget.known` name not in `forgotten`: "Reset ticks" (deletes
    `overrides[name]`) and "Forget" (also adds to `forgotten`); forgotten names listed
    with "Restore". Changes land on Save (Decision 5).
- [ ] **Step 2: Route it** in `SettingsWindow.vue`; strings; ledger row.
- [ ] **Step 3: Verify** `vue-tsc`, lint.
- [ ] **Step 4: Commit** `Quest tracker: settings page`.

---

### Task 8: Dev mode strip

**Files:**
- Create: `src/web/quest-tracker/components/QtDevStrip.vue`
- Modify: `WidgetQuestTracker.vue`, `app_i18n.json`

**Interfaces:**
- Consumes: `DEV_SCENARIOS`, `ScenarioPlayer` (Task 3), `QuestTrackerSession` (Task 4).
- Produces: while `config.dev`, the views show the dev session's view.

- [ ] **Step 1: Wire it** (Decision 8). When `config.dev` turns on: build a second
  session from the already loaded data with `overrides: {}`, `save` a no-op, and
  `requestResync` replaying `player.visibleLines()`. Picking a scenario creates a new
  player at `pos 0`. ◀ / ▶ / ▶▶ / reset call the player, then `devSession.replay`. When
  `config.dev` turns off, drop both and show the real session again. Actions in dev mode
  go to the dev session.
- [ ] **Step 2: The strip** (spike's purple strip): DEV, scenario `<select>`, ◀,
  "event N/M", ▶, ▶▶; below it, collapsible: the last 20 events (`kind` + main fields)
  and `engine.drift()` per version (unknown codes, unmatched texts, unattributed points,
  parser failures).
- [ ] **Step 3: Verify** `vue-tsc`, lint, suite.
- [ ] **Step 4: Commit** `Quest tracker: dev mode`.

---

### Task 9: Expedition-check keeps one copy

**Files:**
- Modify: `src/web/expedition-check/WidgetExpedition.vue`
- Test: `specs/overlay/keep-one-copy.test.ts` (extend)

- [ ] **Step 1: Add the test case** "an existing config with two expedition widgets keeps
  the lower `wmId`" (`isDuplicate` on that list: false for the lower, true for the
  higher).
- [ ] **Step 2: Call `keepOneCopy`** first in `WidgetExpedition`'s setup; when it returns
  false, skip the rest of setup (no `freshlyCreated` handling, no `pushHostConfig`). Keep
  the change localised to the top of setup.
- [ ] **Step 3: Verify** `vue-tsc`, lint, `specs/overlay`, the expedition specs.
- [ ] **Step 4: Commit** with the reasoning: duplicates gave no benefit and each polled
  OCR on its own; the oldest copy and its calibration are kept.

---

### Task 10: Manual check and docs (controller, with the owner)

- [ ] **Step 1: Run the app** with the `run-app` skill and open browser mode at
  `http://localhost:5173`. Check: add the widget from "+"; add it again (the second copy
  vanishes); switch the three views and the guide tabs; turn on dev mode, pick each
  scenario and step through it; tick an objective and undo; Settings → Reset ticks, Save
  (the widget updates); delete the widget (the tracker stops: main log shows the quest
  service off). Add two expedition widgets: one remains.
- [ ] **Step 2: Say what wasn't checked:** the in-game overlay, hotkeys over the game,
  real-log state in the overlay (browser mode only sees it if the DevVM has a log).
- [ ] **Step 3: Docs.** DESIGN §10: record Decisions 1, 4, 5 and the settings that moved
  (pin is live only; known list's purpose). ROADMAP §11: Phase 3 done. Commit
  `Quest tracker docs: Phase 3 widget`.
- [ ] **Step 4:** Final whole-branch review, then the PR into `feat/0.16.3-tonna.1`.

## Not in Phase 3

- Data for Acts 2+, speaker forwarding, `SOURCES.md` updates: Phase 4 (after 1.0, with a
  1.0 log).
- Hiding the widget under game panels (no OCR, DESIGN §2).
- Render or Playwright tests.
