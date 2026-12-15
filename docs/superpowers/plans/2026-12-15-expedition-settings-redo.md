# Expedition settings redo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Price-only reward rows by default, a readable settings screen with a rendered example for every visual setting, and the settings opening on their own when the widget is added.

**Architecture:** Pure logic (names migration, widget width, which settings to open) goes in small `.ts` modules with vitest tests; the Vue files only wire them up. `ExpeditionRow.vue` stays the one renderer for widget, previews and cards.

**Tech Stack:** Vue 3 `<script setup>`, Tailwind 3, vitest (no Vue test utils in the renderer).

**Spec:** `docs/superpowers/specs/2026-12-15-expedition-settings-redo-design.md` (mock-up beside it).

## Global Constraints

- All paths below are under `renderer/`. Commands run from `renderer/`.
- Verify: `npx --no -- vue-tsc --noEmit`, `npx --no -- vitest run`, `npm run lint`.
- `rewardNames` default is `"hidden"`, for new and existing widgets; `uncapNameWidth` is no longer read.
- No change to scanning, OCR, pricing or rune detection. `trackRunes` off still means no detection request.
- Comments explain why (match the file's style); no co-author or agent attribution in commits.
- Each task is its own branch and PR into `release/1.0.101-tonna.2` (the RC branch), squash-merged.

## Review Focus

1. A config saved before this change (`uncapNameWidth: true`, no `rewardNames`) loads as `hidden` and the widget is narrow, not 20ch+ wide - pinned in Task 1.
2. `hidden` with rune display `all`: the second rune line is wider than the price and must not overflow the box - pinned in Task 1.
3. A "?" row in `hidden` shows "?" alone, at least as wide as the floor - pinned in Task 1.
4. Restarting the app with an existing widget must NOT open settings; only an add from the menu does - pinned in Task 3.
5. Adding a second copy opens the older copy's settings, not the removed one's - pinned in Task 3.

---

### Task 1: Reward names setting (branch `fix/expedition-price-only`)

**Files:**
- Create: `src/web/expedition-check/reward-names.ts`
- Modify: `src/web/overlay/widgets.ts` (replace `uncapNameWidth` with `rewardNames`), `src/web/expedition-check/ExpeditionRow.vue` (prop `names`), `src/web/expedition-check/WidgetExpedition.vue` (init, migration, `containerWidth`), `src/web/expedition-check/settings-expedition.vue` (minimal: a `<select>` replacing the checkbox, so the build stays green until Task 2)
- Test: `specs/expedition-check/reward-names.test.ts`

**Interfaces:**
- Produces: `type RewardNames = "hidden" | "short" | "full"`;
  `migrateRewardNames(config: { rewardNames?: RewardNames; uncapNameWidth?: boolean }): void` (sets `"hidden"` when unset, deletes `uncapNameWidth`);
  `rowsWidth(rows: ExpeditionRowData[], names: RewardNames, mode: RuneDisplayMode | null): string` (`mode` null = runes off);
  `ExpeditionRow` prop `names: RewardNames`.

- [ ] **Step 1: Write failing tests** in `reward-names.test.ts`:
  - `migrateRewardNames({ uncapNameWidth: true })` -> `rewardNames === "hidden"`, `"uncapNameWidth" in config === false`.
  - `migrateRewardNames({ rewardNames: "full" })` leaves `"full"`.
  - `rowsWidth(rows, "short", null) === "16rem"` (today's uncapped-off width).
  - `rowsWidth(rows, "full", null)` equals today's formula: `max(len("{q}x {name}") + len(price) + markers, 20) + 6` ch - use a row `{quantity:1, displayName:"rune of wisdom", priceText:"51 exalted"}` -> `"33ch"` (17 + 10, + 6).
  - `rowsWidth([{priceText:"51 exalted", runes:[]}], "hidden", null)` -> `"13ch"` (10 + 3).
  - `rowsWidth([{priceText:"?"}], "hidden", null)` -> `"7ch"` (floor 4 + 3).
  - `hidden` + `"summary"` with a gilded great `opulent`: price + `"★opulent".length + 1`, + 3.
  - `hidden` + `"all"` with runes whose list (sum of `runeLabel(r).length + 2`, times 0.75, ceil) exceeds the price length: the list length wins.
- [ ] **Step 2: Run** `npx --no -- vitest run specs/expedition-check/reward-names.test.ts` - expect FAIL (module missing).
- [ ] **Step 3: Implement `reward-names.ts`.** Move the width logic out of `WidgetExpedition.vue`'s `containerWidth` (keep its comment about markers sharing the price line). The 0.75 factor: the rune list is `text-xs` against the price's `text-lg`; say so in a comment. In `short`/`full` the second line is not counted (unchanged behaviour).
- [ ] **Step 4: Run** the test - expect PASS.
- [ ] **Step 5: Wire up.** `widgets.ts`: `rewardNames: RewardNames` with a doc comment (why hidden is default). `WidgetExpedition.vue`: fresh init sets `rewardNames = "hidden"`; replace the `uncapNameWidth` backfill with `migrateRewardNames(props.config)`; `containerWidth` calls `rowsWidth(rows.value, config.rewardNames, config.trackRunes ? config.runeDisplay : null)`; pass `:names` to `ExpeditionRow`. `ExpeditionRow.vue`: name span only when `names !== 'hidden'`. Settings: replace the uncap checkbox with a three-option select; the rune preview passes the current `rewardNames`. Replace i18n `uncap_name_width` with `reward_names`, `reward_names_hidden|short|full`.
- [ ] **Step 6: Verify** typecheck, full vitest, lint - all pass.
- [ ] **Step 7: Commit** with the reasoning (why hidden by default, why the old setting folds in), push, PR into `release/1.0.101-tonna.2`, squash-merge when checks pass.

### Task 2: Settings screen redo (branch `fix/expedition-settings-redo`, from the release branch after Task 1 merges)

**Files:**
- Create: `src/web/expedition-check/SettingsSection.vue` (heading slot, optional `experimental` pill, top border between sections), `src/web/expedition-check/PreviewPicker.vue` (cards; generic over the option value), `src/web/expedition-check/settings-preview.ts` (the sample rows, moved out of `settings-expedition.vue`)
- Modify: `src/web/expedition-check/settings-expedition.vue` (template rewritten per the mock-up's "Proposed" column; region drag code kept as is), `public/data/en/app_i18n.json` (`expedition_check` keys)
- Test: `specs/expedition-check/settings-preview.test.ts`

**Interfaces:**
- Consumes: `RewardNames`, `ExpeditionRow` prop `names` (Task 1).
- Produces: `PreviewPicker` props `{ modelValue: T; options: Array<{ value: T; label: string; sub?: string }>; columns?: number }`, emits `update:modelValue`, default slot `#preview="{ value }"` rendering the example for one option.
  `PREVIEW_ROWS` exported from `settings-preview.ts`.

- [ ] **Step 1: Write failing test**: `PREVIEW_ROWS` covers what the cards must show - at least one row with a gilded great rune, one with a gilded trap plus a second gilded rune, one with a notable rune that is not gilded, and the three prices are distinct (so By rank vs Plain differs visibly).
- [ ] **Step 2: Run** it - FAIL.
- [ ] **Step 3: Move the sample rows** into `settings-preview.ts` (keep their comment). Run - PASS.
- [ ] **Step 4: Build the components and the screen** per the spec's UI rules and the mock-up: Setup (hotkey, Reset region button -> `DEFAULT_REGION`, status line green/red, collapsed tips + x/y/w/h), Display (Reward names: 3 cards, 2 preview rows each; Price colours: 2 cards, 3 rows each, bound to `colorCodeValues`), Scanning (continuous scan + one-line note + interval), Succession runes (track toggle with one-line note; when on, 3 rune-display cards + marker legend), Troubleshooting collapsed by default (raw OCR checkbox, ratings note). Remove i18n keys no longer used; shorten the rest to one line each.
- [ ] **Step 5: Verify** typecheck, vitest, lint. Then open browser mode (the `run-app` skill), screenshot the Expedition settings tab in each runes on/off state, and compare against the mock-up.
- [ ] **Step 6: Commit, push, PR, squash-merge.**

### Task 3: Open settings when the widget is added (branch `fix/expedition-region-prompt`)

**Files:**
- Create: `src/web/expedition-check/open-on-add.ts`
- Modify: `src/web/expedition-check/WidgetExpedition.vue`
- Test: `specs/expedition-check/open-on-add.test.ts`

**Interfaces:**
- Produces: `settingsToOpenOnAdd(widgets: readonly Widget[], self: Widget): number | null` - `null` unless `self.wmFlags[0] === "uninitialized"`; the oldest same-type widget's `wmId` when `self` is a duplicate, else `self.wmId`.
  `openWidgetSettings(wm: WidgetManager, wmId: number): void` - the same `setFlag("settings::widget=<id>")` + `show` that `Widget.vue`'s `toggleEdit` does.

- [ ] **Step 1: Write failing tests**: fresh only copy -> own id; fresh duplicate (older copy id 3, self 7) -> 3; not fresh (startup) -> null, both as only copy and as duplicate; `openWidgetSettings` with a fake `wm` calls `setFlag(settingsId, "settings::widget=7", true)` then `show(settingsId)`.
- [ ] **Step 2: Run** - FAIL.
- [ ] **Step 3: Implement** `open-on-add.ts`. Run - PASS.
- [ ] **Step 4: Wire up** in `WidgetExpedition.vue`: compute the target before `keepOneCopy` can remove `self`, then open it in `onMounted` + `nextTick` (after `pushHostConfig` for a fresh only copy; for a duplicate, schedule it without mounting assumptions - it is removed on the next microtask).
- [ ] **Step 5: Verify** typecheck, vitest, lint; in browser mode add the widget from the menu and confirm the settings open on the Expedition tab with the green box shown; add it again and confirm the existing widget's settings open.
- [ ] **Step 6: Commit, push, PR, squash-merge.**

### Task 4: Whole-branch review

- [ ] Review the three merged changes against the spec (sonnet subagent); fix what it confirms; owner gets screenshots of the real settings screen and widget. State that nothing was checked in game.
