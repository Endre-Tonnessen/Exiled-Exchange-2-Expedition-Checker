# Quest tracker one-screen UI — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the three-view quest widget with one screen (header, missed/next status block,
buff list with faded-green done rows), and remove the Guide, Compact view, totals chips,
always-on mode, both hotkeys, and the quest/route engine code only they used.

**Architecture:** The engine keeps one job: buff statuses. The view model (`view/`) gains a
`StatusVm` and richer `BuffRow`s (choice groups and point pairs as one row); the Vue components
shrink to `QtHeader`, `QtStatus` (new) and `QtBuffs`. Removal goes last, once nothing calls it.

**Tech Stack:** Vue 3 + TypeScript + Tailwind (renderer), vitest.

**Spec:** [DESIGN_UI.md](DESIGN_UI.md) — read it first; this plan argues from it.

## Global Constraints

- Work in `renderer/` only, plus `renderer/src/web/Config.ts` (upstream file, already diverged)
  and docs. Branch `feat/quest-ui-one-screen` off `feat/quest-tracker-1.0`; one PR,
  squash-merged into `feat/quest-tracker-1.0` (`gh pr merge --squash`). Never into `main`.
- No `Co-Authored-By` or agent attribution anywhere (CLAUDE.md).
- Commands: `cd renderer && npx --no -- vitest run <path>`, `npx --no -- vue-tsc --noEmit`,
  `npm run lint`. Never bare `npx`.
- Edit with Edit/Write, not sed. Keep the "why" comments' style; each new file gets the
  `Origin:` / `Read notes/quest-tracker/SOURCES.md before updating.` header like its neighbours.
- Widget width stays `23rem`; the body scrolls at `max-height: 70vh` under the header.
- The `?` tooltip uses the word "unconfirmed" (owner-approved README wording).
- Tag `archive/quest-guide` (d9e948fe) already exists; don't move it.
- Nothing personal in tests or fixtures: invented names only (`Testa`), as today.

## Review Focus

1. **Flip an assumed buff in an act already left** → it must become a sure miss and appear in
   the Missed box, not stay "done". (Task 1 engine test; Task 2 view test.)
2. **Configs saved by today's build** (fields `defaultView`, `guideTab`, `showOptional`,
   `showLeague`, `alwaysShow`, `cycleViewKey`, `tickNextKey`; overrides with `route:`/`quest:`
   items) → load without error; removed fields and items are gone after load. (Tasks 3, 4.)
3. **No character yet, or a character with no area yet** → the screen renders: no Missed box
   errors, Next is the first buff in route order or empty. (Task 2.)
4. **A passive/weapon-set pair whose two halves have different statuses** → stays two rows;
   merging must never hide a miss. (Task 2.)
5. **Choice group "not taken"** after a stand-in proved the group → every option reads not
   collected; the act count and Missed box agree. (Tasks 1, 2.)

---

### Task 1: Hand flip that beats "unconfirmed", and its session action

**Files:**
- Modify: `renderer/src/web/quest-tracker/engine/buffs.ts` (the status ladder, ~line 255-298)
- Modify: `renderer/src/web/quest-tracker/session.ts`
- Modify: `renderer/src/web/quest-tracker/view/undo-label.ts`
- Modify: `renderer/public/data/en/app_i18n.json` (`quest_tracker` block)
- Test: `renderer/specs/quest-tracker/buffs.test.ts`, `session.test.ts`, `undo-label.test.ts`

**Interfaces:**
- Produces: `QuestTrackerSession.setBuffDone(name: string, changes: Record<string, boolean>): void`
  — sets `buff:<id>` overrides to each given `done` value as **one** undo entry.
- Produces: `UndoDescriptor` member `{ kind: "buff"; id: string; done: boolean }`; `id` is the
  first key of `changes` whose value is `true`, else the first key; `done` is that key's value.
- Produces: i18n keys `undo_buff_done` ("mark {0} as taken"), `undo_buff_open` ("mark {0} as not taken").

- [ ] **Step 1: Write the failing engine tests** in the "1.0: visited areas, unconfirmed,
  stand-ins" block of `buffs.test.ts`, using its `siEngine`/`base10`:

```ts
it("a hand 'not taken' beats unconfirmed: missed once the act is left", () => {
  const e = siEngine((s) => base10(s).enter("G2_1").enter("G2_town").enter("G3_1"));
  expect(e.buffStatus("Testa", "si-sage")).toBe("unconfirmed");
  e.setItemOverride("Testa", "buff:si-sage", { done: false });
  expect(e.buffStatus("Testa", "si-sage")).toBe("missed");
});
it("a hand 'not taken' in the buff's own act reads ahead, not unconfirmed", () => {
  const e = siEngine((s) => base10(s).enter("G2_1").enter("G2_town"));
  e.setItemOverride("Testa", "buff:si-sage", { done: false });
  expect(e.buffStatus("Testa", "si-sage")).toBe("ahead");
});
it("'not taken' on every option of a stand-in-proven group: none collected", () => {
  const e = siEngine((s) => base10(s).enter("G2_2") /* + the Ancestor stand-in line */);
  for (const id of ["tat-a", "tat-b"]) e.setItemOverride("Testa", `buff:${id}`, { done: false });
  expect(["tat-a", "tat-b"].map((id) => e.buffStatus("Testa", id))).not.toContain("collected");
});
```
  For the third test, fire the Ancestor stand-in the way the existing stand-in tests in this
  block do (copy their builder call).

- [ ] **Step 2: Run** `npx --no -- vitest run specs/quest-tracker/buffs.test.ts` — the first two FAIL
  (status stays `unconfirmed`).

- [ ] **Step 3: Implement** in the ladder of `engine/buffs.ts`: the `unconfirmed` rung is skipped
  when `done === false`. Add a one-line why-comment (a hand "not taken" is the player's word;
  DESIGN_UI §5.3). Nothing else in the ladder changes.

- [ ] **Step 4: Write the failing session and label tests.**
  `session.test.ts`: after a snapshot with `townPoints()` lines, `session.setBuffDone("Testa",
  { cold: true, spirit: false })` → `engine.buffStatus("Testa","cold")==="collected"`,
  `save` called once, `undoTop()` equals `{ kind: "buff", id: "cold", done: true }`; then
  `undo()` → `engine.overrides().Testa?.items["buff:cold"]` is undefined.
  `undo-label.test.ts`: `{kind:"buff", id:"cold", done:true}` → key `undo_buff_done`, args
  `["+10% to Cold Resistance"]`; `done:false` → `undo_buff_open`.

- [ ] **Step 5: Implement** `setBuffDone` via the existing private `act()` (one undo entry), the
  `buff` case in `undoLabel` (label via `buffText` as the `assign` case does), and the two i18n keys.

- [ ] **Step 6: Run** the three test files — PASS. Then `npx --no -- vitest run specs/quest-tracker` — PASS.

- [ ] **Step 7: Commit** `Quest tracker: hand 'not taken' beats unconfirmed; setBuffDone`.

---

### Task 2: View model for the one screen (additive)

Old fields (`compact`, `totals`, `route`, `quests`, `jump`) stay until Task 3, so the build stays green.

**Files:**
- Modify: `renderer/src/web/quest-tracker/view/types.ts`, `view/rows.ts`, `view/build.ts`
- Test: `renderer/specs/quest-tracker/view-rows.test.ts`

**Interfaces:**
- Consumes: `engine.buffStatus`, `engine.groupPickUnknown`, `engine.choicePick`, `index.edges`.
- Produces in `view/types.ts`:

```ts
export interface BuffOption extends BuffLabel { id: string; picked: boolean }
export interface BuffRow {
  // existing fields stay: id, text, kind, amount, where, source, status, confirm, choice, goBack
  ids: string[];              // every buff id this row stands for (flip/pick targets)
  also: BuffLabel[];          // labels merged after this one (a passive/weapon-set pair); [] normally
  options: BuffOption[] | null; // a choice group: every option in data order; null otherwise
  act: string;                // acts.json display name of the buff's act
}
export interface StatusVm {
  missed: BuffRow[];          // status "missed" only, in play order
  next: BuffRow | null;       // the "here" row, else the first "ahead" row in route order
  after: BuffRow[];           // up to 2 "ahead" rows after `next`, route order
  moreInAct: number;          // further "ahead" rows in next's act beyond `after`
  campaignDone: boolean;      // no row is "here" or "ahead"
}
// BuffActVm gains `done: number` (units collected or unconfirmed); `finished` becomes
// done === total. `oneOf` is replaced by `options` (delete `oneOf` in Task 3).
// QuestView gains `status: StatusVm`.
```

- Row rules (in `rows.ts`, function `actRows(engine, index, name, buffs: BuffDef[]): BuffRow[]`):
  - **A choice group is always one row**, at its first option's place. `options` lists every
    option; `picked` from `engine.choicePick` or a `done: true` hand override. Status of the
    unit: collected if any option collected; else unconfirmed if any unconfirmed; else here
    if any here; else missed if all missed; else ahead. Label (`text/kind/amount`) is the
    picked option's, else the first option's (the component shows "choice" beside it).
  - **A points pair merges:** two consecutive rows with the same `source`, the same `areas`
    (as sets), both `points` buffs, and **equal status** become one row: the first's fields,
    `ids` both, `also` the second's label. Different status → two rows (Review Focus 4).
- Act counts count these rows as units: `done` = rows collected or unconfirmed, `missed` =
  rows missed, `total` = rows.
- Route order of a row = the minimum `index.edges[].index` over its buffs' areas (today's
  `comingBuff` `pos`, generalised to `ids`); rows with no edge sort last.

- [ ] **Step 1: Write the failing tests** in `view-rows.test.ts` (use its `engineFor`, `buildView`
  with `{ selected: null, forgotten: [], settings: {…} }` as the existing tests do):
  - `"a choice group is one row with every option"`: miniData, base log → the a1 act has
    exactly one row with `ids` `["ch-str","ch-int"]` and `options.length === 2`.
  - `"a points pair with equal status merges"`: push to miniData two buffs `pair-p`
    (`points: {pool:"passive",amount:2}`, kind `passive`) and `pair-w` (`points:
    {pool:"weapon-set",amount:2}`, kind `weapon-set`), both `areas:["G1_5"]`, same `source`;
    log enters G1_5 and gets both points lines → one row, `ids` both, `also.length === 1`.
  - `"a pair with different status stays two rows"`: only the passive line arrives → two rows.
  - `"status: missed box lists a flipped assumed buff"`: standInData, 1.0 log through G2_1,
    G2_town, G3_1, then `e.setItemOverride("Testa","buff:si-sage",{done:false})` →
    `view.status.missed.map(r=>r.id)` contains `"si-sage"`.
  - `"status: next is the here row, then ahead rows in route order"`: miniData, base log
    then `enter("G1_3")` → `status.next.ids` contains `"spirit"`; `status.after` are the next
    ahead rows by route order; `moreInAct` counts the rest of act a1.
  - `"status: no character renders empty"`: no lines → `view.status` equals
    `{ missed: [], next: null, after: [], moreInAct: 0, campaignDone: false }`.
  - `"status: a character with no area yet gets the first buff in route order"`: a log with
    only a level-up line → `status.next` is the earliest-route row.
  - `"act done counts unconfirmed as done"`: standInData 1.0 log past G2 → act a2's `done`
    includes `si-sage`.

- [ ] **Step 2: Run** `npx --no -- vitest run specs/quest-tracker/view-rows.test.ts` — FAIL.

- [ ] **Step 3: Implement** `actRows` and `statusVm(rows: BuffRow[], index: QuestIndex): StatusVm`
  in `rows.ts`; `buildView` uses `actRows` for `buffActs` and sets `status`. Keep `buffRow`
  as the single-buff builder (fill `ids: [buff.id]`, `also: []`, `options: null`, `act`).
  Old `oneOf` stays filled until Task 3 so `QtBuffs` keeps compiling.

- [ ] **Step 4: Run** the file — PASS; then the whole `specs/quest-tracker` folder. Existing
  view tests that counted choice options as separate rows: update their expectations to the
  one-row rule (that change is the spec, DESIGN_UI §5.3), nothing else.

- [ ] **Step 5: Commit** `Quest tracker view: status block model, choice and pair rows`.

---

### Task 3: The one screen, and removal of what it no longer shows

**Files:**
- Create: `renderer/src/web/quest-tracker/components/QtStatus.vue`
- Modify: `components/QtHeader.vue`, `components/QtBuffs.vue`, `components/use-labels.ts`,
  `WidgetQuestTracker.vue`, `widget.ts`, `settings-quest-tracker.vue`, `view/types.ts`,
  `view/build.ts`, `view/header.ts`, `renderer/src/web/Config.ts`, `app_i18n.json`
- Delete: `components/QtCompact.vue`, `components/QtGuide.vue`, `components/QtTotals.vue`,
  `view/jump-banner.ts`, `specs/quest-tracker/jump-banner.test.ts`,
  `specs/quest-tracker/panel-background.test.ts`
- Test: `specs/quest-tracker/session.test.ts` (fillDefaults), `view-header.test.ts`

**Interfaces:**
- Consumes: `StatusVm`, `BuffRow.ids/also/options`, `BuffActVm.done`, `session.setBuffDone`.
- `QtStatus.vue`: props `{ status: StatusVm }`, no emits.
- `QtBuffs.vue`: props `{ view: QuestView; collapseFinished: boolean }`; emits
  `(e: "flip", row: BuffRow)`, `(e: "pick", row: BuffRow, optionId: string | null)`,
  `(e: "assign", key: string, buffId: string)`.
- `QtHeader.vue`: props `{ view: QuestView; undoTitle: string | null }`; emits select, pin, undo.
- Widget handlers: `flip(row)` → `setBuffDone(name, Object.fromEntries(row.ids.map(id => [id,
  !(row.status === "collected" || row.status === "unconfirmed")])))`;
  `pick(row, id)` → every `row.ids` entry `false` except `id` → `true` (`null`: all `false`).
- `QuestView` after this task: `{ character, header, characters, banner, status, buffActs,
  unassigned }`. Removed from types: `ViewId`, `CompactVm`, `TotalChip`, `ObjectiveRow`,
  `RouteZoneVm`, `QuestRow`, `BuffRow.oneOf`; `ViewSettings` keeps only `collapseFinished`.
- `QuestTrackerWidget` loses `defaultView`, `guideTab`, `showOptional`, `showLeague`,
  `alwaysShow`, `cycleViewKey`, `tickNextKey`. `fillDefaults` deletes those keys if present.
  `visibilityFlags` and `panelBackground` go; the widget always sets
  `wmFlags = ["invisible-on-blur"]`.

Look (DESIGN_UI §5.2-5.3; colours are Tailwind):
- Missed box `bg-red-900/60 border-red-700`; each row: label, source, "go back: {where} ({act})".
  None missed: one line `text-green-400` "Nothing missed".
- Next box `bg-gray-900/60 border-gray-600`: `next` label + zone (📍 when here); dim line
  "then {a}, {b} · {n} more in {act}" (omit parts that are empty). `campaignDone`: "Campaign done".
- Rows: collected/unconfirmed `text-green-400 opacity-45` with ✔; unconfirmed adds a small `?`
  with `title` = i18n `assumed_hint` ("unconfirmed: the game doesn't log this reward; click if
  you didn't take it"); here: normal text, `border-l-2 border-yellow-400`, 📍; ahead: normal, ○;
  missed: `text-red-400`, ✘, "go back: {zone}". Source as second dim line. `also` labels join
  the first with ", ". `cursor-pointer` on every row; the row's `title` names the confirm
  source when `confirm` is set (log / by hand / from NPC line).
- A choice row click toggles a local open state showing one button per option plus
  "not taken"; a button emits `pick`. A plain row click emits `flip`.
- Act header: name, `{done}/{total}`, "· {n} missed" in red. Finished acts start collapsed
  when `collapseFinished` (an act with a miss is never finished, so it starts open).
- Under the list, unchanged: unassigned block, limits notice + poe.ninja link, log hint.

- [ ] **Step 1: Write the failing tests.** `session.test.ts`: a config object carrying all seven
  removed fields → after `fillDefaults`, none of those keys is `in` the object and
  `collapseFinished`, `overrides`, `dev` keep their defaults; drop its `visibilityFlags`
  import and cases. `view-header.test.ts`: remove `totalChips` cases.
- [ ] **Step 2: Run** them — FAIL.
- [ ] **Step 3: Build the components and the widget shell** per the Interfaces and Look above;
  delete the three components, the jump banner and its test, the view switch and `onAction`'s
  two targets (the `widget-action` listener goes if nothing else uses it), `totalChips`, and
  the removed fields from `buildView`. `Config.ts`: remove the `quest-tracker` hotkey case
  (lines ~868-875); keep the `enabled:` line that tells main to read the log.
  `settings-quest-tracker.vue`: keep the client-log path, `collapseFinished`, `dev`; remove
  the rest. `app_i18n.json`: add `nothing_missed`, `missed_title`, `next_title`, `go_back`,
  `then_more`, `campaign_done`, `assumed_hint`, `not_taken`, `pick_option`; delete keys no
  file references any more (`git grep` each).
- [ ] **Step 4: Run** `npx --no -- vue-tsc --noEmit`, `npm run lint`,
  `npx --no -- vitest run specs/quest-tracker` — all PASS.
- [ ] **Step 5: Look at it in browser mode** (run-app skill; tray "Open in Browser", dev mode
  on, the showcase and act scenarios): one screen, a red Missed box in a scenario with a
  miss, green "Nothing missed" in one without, faded-green rows, click flips a row and undo
  restores it, a choice row offers its options. Report what was and wasn't checked.
- [ ] **Step 6: Commit** `Quest tracker: one screen (status block, faded done rows); drop Compact, Guide, totals, always-show, hotkeys`.

---

### Task 4: Remove the quest and route-tick engine, and quests.json

Nothing calls this code after Task 3; this task deletes it and its tests.

**Files:**
- Delete: `engine/evidence.ts`, `engine/status.ts`, `engine/route.ts`,
  `renderer/public/data/quest-tracker/quests.json`, `specs/quest-tracker/status.test.ts`,
  `specs/quest-tracker/route.test.ts`
- Modify: `engine/engine.ts`, `engine/state.ts`, `session.ts`, `data/load.ts`, `data/index.ts`,
  `data/types.ts`, `view/rows.ts`, `view/build.ts`, `view/undo-label.ts`,
  `specs/quest-tracker/support/{mini-data,disk-data,validate-data}.ts`, the tests that use
  removed APIs (`data`, `feed`, `scenarios-act1/5/6`, `session`, `undo-label`, `view-rows`,
  `validate-data`)

**Interfaces:**
- Removed: `QuestEngine.questStatus`, `firedSteps`, `jumpOffer`, `acceptJump`, `undoJump`,
  `routeObjectiveDone`, private `updateRoute`/`zoneOf`, the `compiled` signals, snapshot
  `quests` and character `evidence`/`routeIndex`; `CharacterState.evidence`, `routeIndex`;
  session `tickObjective`, `toggleQuestDone`, `acceptJump`; `UndoDescriptor` kinds `tick`,
  `quest`, `jump`; rows `objectiveRow`, `passesFilters`, `markerIndex`, `nextObjective`,
  `questRows`; `QuestIndex.questById`; `QuestData.quests`, `QuestDef`, `QuestStep`,
  `QuestStatus` and the `quest` signal kind; `"quests"` from `QuestDataFile` and `FILES`;
  `BuffDef.quest` if nothing reads it.
- Narrowed: `ItemKey = \`buff:${string}\``.
- Kept: `index.edges` (route order for Next), `route.json` unchanged, `engine.totals` and
  `pickUnknown` (scenario tests use them as oracles).
- Produces: the session constructor drops override items whose key doesn't start with
  `buff:` before handing them to the engine (Review Focus 2).

- [ ] **Step 1: Write the failing test** in `session.test.ts`: `setup({ Testa: { items: {
  "route:x": {done:true,skipped:false,ticks:[]}, "quest:y": {done:true,skipped:false,ticks:[]},
  "buff:cold": {done:true,skipped:false,ticks:[]} }, assign: {} } })` →
  `Object.keys(session.engine.overrides().Testa.items)` equals `["buff:cold"]`.
- [ ] **Step 2: Run** it — FAIL.
- [ ] **Step 3: Delete and trim** per Interfaces. Scenario tests: delete only the assertions on
  quest status, objectives and jumps; keep every buff, totals and drift assertion.
  `validate-data`: drop the quests checks and route→quest references; keep route→buff and
  area checks. `SOURCES.md`: replace the quests.json entry with one line — removed in this
  change, last present at tag `archive/quest-guide`, origin as recorded there.
- [ ] **Step 4: Run** `npx --no -- vue-tsc --noEmit`, `npm run lint`,
  `npx --no -- vitest run` (whole renderer) — all PASS. `git grep -n "quests.json\|questStatus\|routeIndex" renderer/src renderer/specs` → no hits.
- [ ] **Step 5: Commit** `Quest tracker: remove quest evidence, route ticks, jump detection and quests.json`.

---

### Task 5: Docs, ledger, and the PR

**Files:** `README.md` (quest-tracker section), `guides/quest-tracker.md`, `ROADMAP.md` §11,
`notes/quest-tracker/DECISIONS.md`, `notes/quest-tracker/DESIGN_UI.md` (status line),
`LOCAL_DIVERGENCE.md` (quest-tracker row: `Config.ts` no longer has the hotkey case).

- [ ] **Step 1:** README and guide describe one screen opened with the overlay: Missed / Next /
  list, `?` = unconfirmed and click to correct; drop Compact, Guide, hotkeys, Always show. The
  owner-approved paragraph on the log's limits stays **verbatim**.
- [ ] **Step 2:** ROADMAP §11: status line → one screen built; the "Later" always-on view is
  ruled out (owner 2026-12-15: not looked at mid-run). DECISIONS.md: a "UI one screen" entry
  with DESIGN_UI §4's three choices, one line each.
- [ ] **Step 3:** LOCAL_DIVERGENCE quest-tracker row: `Config.ts` now only adds the
  log-reading `enabled` line (check what remains in the file and state exactly that).
- [ ] **Step 4:** Staged-diff privacy check (no names, paths, tokens); commit
  `Quest tracker one-screen UI: docs and ledger`; push; `gh pr create --base feat/quest-tracker-1.0`
  with the reasoning; merge with `gh pr merge --squash --delete-branch` once checks pass.
- [ ] **Step 5:** Tell the owner: typecheck, lint, tests, browser-mode check done; **in-game check
  not done** (owner's). Update memory `progress-quest-compact-view`.
