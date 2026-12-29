# Add-once Widget and Save Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Save writes the settings file at once, and the Expedition widget exists at most once
and keeps every setting when it is removed and added again, through a widget kind that future
tools can reuse.

**Architecture:** "Off" is a flag on the widget, which stays in the config with its settings.
`OverlayWindow` turns such a widget off and on instead of deleting and creating it, and doesn't
mount it while off. The decisions live in one pure module, `overlay/add-once.ts`.

**Tech Stack:** Vue 3.2.37, TypeScript, vitest 4.1.11, happy-dom 21.0.4, `@vitejs/plugin-vue` 4.6.2
(all installed).

**Spec:** [2026-12-29-add-once-widget-design.md](../specs/2026-12-29-add-once-widget-design.md)

## Global Constraints

- No new packages. No file under `main/` changes. `configVersion` is not bumped.
- Upstream files: only the edits named here, each additive and as small as possible.
- Price check and rune detection behave as before; an off widget does no work.
- The quest tracker is not converted. Upstream's own widgets behave as before.
- Branches come off `release/1.0.104-tonna.3`, PR into it, squash-merged. Never on `main`.
- Commits: the owner is the sole author; no co-author or agent lines. Nothing personal in the
  diff. `LOCAL_DIVERGENCE.md` changes in the same commit as the upstream edit.
- Comments say why. New files start with the `// tonna-ee2:` header of `overlay/keep-one-copy.ts`.
- Edit source with Edit/Write. `npx --no -- <tool>` only.

## Review Focus

1. **Remove, then "+" at once**, before the next tick: ends on, with the hotkey registered (Task 3).
2. **A scan reply arriving after removal**, in continuous mode: starts nothing (Task 3).
3. **A cleared hotkey** (`null`): still cleared after re-adding, not back to Shift + M (Task 3).
4. **A settings broadcast while off** (a browser tab saving): stays off, settings intact (Task 3).
5. **Save with the settings page of a widget open after a region change:** the results box keeps
   its new place (Task 1).

## Order

| Step | Branch | Who |
|---|---|---|
| Plan and designs merged | `docs/rune-presets-design` | session |
| Task 1 | `fix/save-writes-at-once` | session |
| Tasks 2 and 3 | `feat/add-once-widget` | session |
| Audit of the whole diff | same | a fresh Opus agent |
| In-game check | a test build | owner |

The rune presets get their own plan after the in-game check, so it can use what this teaches.

---

### Task 1: Save writes at once, and tests that mount the real app

**Files:**
- Create: `renderer/vitest.mounted.config.ts`, `renderer/specs/mounted/boot.ts`,
  `renderer/specs/mounted/settings-save.test.ts`
- Modify: `renderer/vitest.config.ts` (upstream's), `renderer/src/web/settings/SettingsWindow.vue`
  (`save()`), `LOCAL_DIVERGENCE.md` (a new row for the Save fix and the test projects), `CLAUDE.md` "Layout and commands" (one line)

**Interfaces:**
- Produces, from `specs/mounted/boot.ts`:

```ts
/** Mounts the real OverlayWindow with the real Config.ts and a faked Host. */
export function boot(opts?: { expedition?: object; stored?: string }): Promise<Booted>;
interface Booted {
  wm: WidgetManager; config: () => Config; expedition: () => ExpeditionWidget | undefined;
  settings: () => { configClone: Config; save(): void; cancel(): void };
  unmount(): void;
}
export function flush(): Promise<void>;                    // 10 ticks
export const sent: Array<{ name: string; payload: any }>;  // everything sent to main
export function saves(): typeof sent;                      // the save-config events
export function shortcuts(): string[];                     // of the last update-host-config
export function scanRequests(): number;                    // request-ocr events
export function echoLastSave(): void;                      // main's config-changed broadcast
export function scanReply(): void;                         // one expedition-price ocr-text
export function defaultStored(expedition?: object): Config; // config with all needed widgets; Expedition is wmId 7, hotkey F7, anchor x 40
```

- [ ] **Step 1: Two test projects.** `vitest.mounted.config.ts` exports a config with plugins
  `tsconfigPaths()` and `vue({ template: { transformAssetUrls: { tags: {} } } })`, and test
  `{ name: "mounted", environment: "happy-dom", include: ["specs/mounted/**/*.test.ts"] }`.
  No setup file: `specs/vitest.setup.ts` mocks `Config.ts`. In `vitest.config.ts` add to `test`:

```ts
projects: [
  { extends: true, test: { name: "unit", exclude: ["specs/mounted/**", "**/node_modules/**"] } },
  "./vitest.mounted.config.ts",
],
```

- [ ] **Step 2: Write `boot.ts`** from the spike's harness (`.superpowers/rune-presets-kit/add-once-spike.test.ts`,
  local and gitignored; without it, rebuild: mock `background/IPC`, `Prices`, `Leagues`, `client-log`,
  `@/assets/data`, the other settings pages and `widget-registry`). `unmount` always runs in
  `afterEach`, and every test starts with a fresh event bus and an empty document: in the spike,
  one failing test broke all that followed.

- [ ] **Step 3: Write the failing test**, `settings-save.test.ts`:

```ts
it("Save writes the file once, without waiting for a blur", async () => {
  // settings open; configClone.fontSize = 20; save(); flush()
  expect(saves()).toHaveLength(1);
  expect(JSON.parse(saves()[0].payload.contents).fontSize).toBe(20);
  // window blur; flush()
  expect(saves()).toHaveLength(1);
});
it("a changed region keeps the results box in its new place", async () => {
  // region.x = 0.5 (width 0.2) in the clone; save(); echoLastSave(); flush()
  expect(expedition().anchor.x).toBeCloseTo(71);
  expect(JSON.parse(saves()[0].payload.contents).widgets.find(isExpedition).anchor.x).toBeCloseTo(71);
});
it("Cancel writes nothing", ...);              // saves() is empty, fontSize unchanged
it("a blur with settings open writes nothing", ...); // saves() is empty, settings still "show"
```

- [ ] **Step 4: Run** `npx --no -- vitest run --project mounted`. Expected: the first two fail
  (no save sent), the last two pass.

- [ ] **Step 5: Fix `save()`** in `SettingsWindow.vue`, with a comment giving both reasons
  (saveConfig refuses while this window is shown; the box follows its region on the next flush):

```ts
updateConfig(configClone.value!);
pushHostConfig();
wm.hide(props.config.wmId);
nextTick(() => saveConfig());
```

- [ ] **Step 6: Run** in parallel in `renderer/`: `npx --no -- vitest run`, `npx --no -- vue-tsc --noEmit`,
  `npm run lint`. Expected: all pass, and the unit project has as many tests as before.
- [ ] **Step 7:** ledger entry, commit "Save writes the settings file at once", PR, merge.

---

### Task 2: The add-once module

**Files:**
- Create: `renderer/src/web/overlay/add-once.ts`, `renderer/specs/overlay/add-once.test.ts`
- Modify: `renderer/src/web/overlay/widgets.ts` (`WidgetSpec` gets `addOnce?: boolean`)

**Interfaces (produces):**

```ts
export const OFF_FLAG = "widget::off";
export function isOff(widget: Pick<Widget, "wmFlags">): boolean;
/** Remove was pressed. True: turned off in place. False: the caller must delete it. */
export function turnOff(widgets: readonly Widget[], wmId: number, spec?: WidgetSpec): boolean;
/** "+" was pressed. The existing widget, now on, or null: the caller must create one. */
export function turnOn(widgets: readonly Widget[], wmType: string, spec?: WidgetSpec):
  { widget: Widget; wasOff: boolean } | null;
```

Off sets `wmWants: "hide"` and adds `OFF_FLAG` and `"menu::skip"`, each once; on removes both
flags. No other field changes.

- [ ] **Step 1: Write the failing tests**, one per line:
  - off then on: the widget deep-equals the original except `wmWants`, unknown fields included
  - turning off twice leaves each flag once; other flags survive off and on
  - `turnOff` returns false and changes nothing: without a spec, without `addOnce`, for an unknown
    `wmId`, and while another widget of the same type exists
  - `turnOn` returns null: without `addOnce`, and when the type isn't in the list
  - `turnOn` on a widget that is on returns it with `wasOff: false`, unchanged
  - with two of a type, `turnOn` picks the lowest `wmId`
- [ ] **Step 2: Run** `npx --no -- vitest run --project unit specs/overlay/add-once.test.ts`. Expected: FAIL, module missing.
- [ ] **Step 3: Implement.** The file comment says why the kind exists, that the last copy is
  turned off but an extra one is deleted (`keepOneCopy` uses the same `remove`), and that work in
  `main/` which looks for a widget by itself must check `isOff`.
- [ ] **Step 4: Run** the same command. Expected: PASS. Commit "Add-once widgets: turn off and on in place".

---

### Task 3: The overlay uses it, Expedition is converted

**Files:**
- Modify (upstream's): `renderer/src/web/overlay/OverlayWindow.vue`, `renderer/src/web/Config.ts`
- Modify (ours): `renderer/src/web/expedition-check/WidgetExpedition.vue`, `open-on-add.ts`
- Create: `renderer/src/web/overlay/open-widget-settings.ts`, moved out of `open-on-add.ts`:
  `openWidgetSettings(wm: WidgetManager, wmId: number): void`, unchanged
- Test: `renderer/specs/mounted/add-once.test.ts`; `specs/expedition-check/open-on-add.test.ts` (import path)
- Docs: `LOCAL_DIVERGENCE.md` (new row), `guides/expedition-price-check.md`,
  `notes/expedition/README.md`, `ROADMAP.md` §30

**Interfaces:** consumes Task 1's `boot.ts` and Task 2's module.

- [ ] **Step 1: Write the failing tests**, `add-once.test.ts`. "Remove" holds the widget's own
  Delete button for 1.1 s with fake timers.

| Test | Asserts |
|---|---|
| remove, restart, add again | off: `#widget-7` gone, `shortcuts()` lacks F7, one save. Restart from the saved text: still off, `scanRequests()` is 0. "+": one Expedition widget, every field equal to before except `wmWants`, `wmZorder`, `wmFlags`; F7 back; settings window not opened |
| late reply after removal, `continuousScan: true` | `scanReply()`, 20 s of fake time: `scanRequests()` is 0 |
| cleared hotkey | `hotkey: null` is still `null` after re-adding |
| broadcast while off | `echoLastSave()`: still off, settings equal |
| remove then "+" without a tick between | on, one copy, F7 in the last `shortcuts()` |
| "+" while on | one copy, unchanged, settings window shown |
| first "+" ever | hotkey "Shift + M", settings window shown |
| stored file with two copies | wmId 7 stays, on; the other is gone from the list |
| a widget without `addOnce` | removed from the list |
| every `addOnce` widget in the real registry | `instances` is `"multi"`; `turnOff` then `turnOn` gives it back |

- [ ] **Step 2: Run** `npx --no -- vitest run --project mounted`. Expected: the tests of new behaviour fail; first
  "+", two copies, and without `addOnce` pass.
- [ ] **Step 3: `OverlayWindow.vue`.** `remove`: when `turnOff` returns true, push and save on the
  next tick, and return. `create`: when `turnOn` returns a widget, `show` it; if it was off, push
  and save on the next tick, else `openWidgetSettings`; return. The `widgets` returned to the
  template leaves out off widgets. Name the object given to `provide("wm", …)`, as `create` needs it.
- [ ] **Step 4: `Config.ts`.** First line of the widget loop in `getConfigForHost`:
  `if (isOff(widget)) continue;`
- [ ] **Step 5: `WidgetExpedition.vue`.** `addOnce: true` in its spec; keep the two `Host.onEvent`
  controllers and abort them in `onUnmounted`. `keepOneCopy` stays.
- [ ] **Step 6: Run** the mounted project. Expected: PASS. Fix the render error of a second copy without
  an `anchor` only if the two-copies test still shows it: "+" can no longer cause it.
- [ ] **Step 7: Docs.** The guide says removing turns the widget off and keeps its settings.
  `docs/widgets.md` is upstream's and stays as it is.
- [ ] **Step 8: Full check, in parallel:** renderer `vitest run`, `vue-tsc --noEmit`, `npm run lint`; main
  `vitest run`, `tsc --noEmit`. Then `git diff --stat release/1.0.104-tonna.3 -- main` prints nothing.
- [ ] **Step 9: Real app in the VM** (`run-app` skill, browser mode): remove, "+", reload; Save. Dev mode
  doesn't write the settings file, so a real restart is left to the test build.
- [ ] **Step 10:** commit "Removing the Expedition widget keeps its settings", PR. Audit agent reads the
  diff and both documents. Its findings go to the owner before the merge.

---

### Owner's check in game

With a test build of the release branch, made as `RELEASING.md` describes. Not published.
**Copy `apt-data` somewhere safe first**: the build uses the real settings.

1. Change the hotkey and move the green box. Save. Does the results box sit beside the new box?
2. Open settings again and quit the app from there. Start it. Are the changes there?
3. Remove the Expedition widget. Does the hotkey do nothing now?
4. Restart. Still gone, and the hotkey still dead?
5. Add it with "+". Is everything as it was, and does a price check work?
6. Press "+" for Expedition once more. Do its settings open, with no second box?
