# Expedition setup help Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Expedition widget tells the player what went wrong (OCR failure, region in the wrong place, region too wide) and the settings panel carries short setup tips and the OCR status.

**Architecture:** Main replies to every Expedition OCR request, now also on failure, with an `error` (and, on success, the `engineLanguage` the bridge already reports) on the existing `MAIN->CLIENT::ocr-text` event. A new pure renderer module `scan-status.ts` turns replies into a problem the widget shows and keeps the last OCR status in a module-level ref that the settings panel (same renderer page, `SettingsWindow.vue`) reads.

**Tech Stack:** Electron main (TypeScript), Vue 3 + Tailwind renderer, vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-expedition-setup-help-design.md`

## Global Constraints

- The price check must behave identically (same timing, same accuracy); only replies and messages are added. The success path of `runOcrAndReply` keeps its payload fields and order of work.
- `trackRunes` unset ⇒ no detection work. Nothing here may start detection.
- A failing test before each fix. "Tests pass" ≠ "works in game": say which.
- Upstream files (`ipc/types.ts`, `main/src/shortcuts/Shortcuts.ts`, `SettingsWindow.vue`): changes stay additive; `LOCAL_DIVERGENCE.md` §3 already lists these hooks — update it only if a new upstream file is touched.
- Comments explain why; keep the existing ones.
- Public repo: no personal data, no machine paths. No `Co-Authored-By` or agent attribution in commits or PRs.
- Commands: `cd renderer && npx --no -- vitest run <file>`, `npx --no -- vue-tsc --noEmit`, `npm run lint`; `cd main && npx --no -- vitest run <file>`, `npx --no -- tsc --noEmit`, `npm run lint`. Never bare `npx`.
- i18n strings go in `renderer/public/data/en/app_i18n.json` under the same block as `no_data` (line ~291; only `en` has Expedition keys).
- Branches: each group branches off `feat/expedition-refactor`, PRs into it, merged with `gh pr merge --merge`. `git … main` is ambiguous here: use `main --`.

## Review Focus

1. **Continuous scan + persistent OCR failure** (no language pack): every poll fails. Expect one steady error message, not flicker, and polling continuing (the reply clears `pollSentAt`). Test in Task 2.
2. **A failure followed by a success**: the error must clear on the next non-skipped reply. Test in Task 2.
3. **`skipped` replies** (game not in front) must neither set nor clear the error. Test in Task 2.
4. **Rune reply arrives after, or never** (runes off, or detection failed): the "too wide" hint shows only when trackRunes is on AND a rune reply for the current panel came back with zero rows AND priced rows exist. Test in Task 3.
5. **Very long error text** (PowerShell stderr dump): capped so the widget stays readable. Test in Task 1.

---

## Group 1 — branch `fix/expedition-ocr-errors`

### Task 1: Main replies on OCR failure, with the error text and the engine language

**Files:**
- Create: `main/src/shortcuts/ocr-error.ts`
- Test: `main/specs/shortcuts/ocr-error.test.ts`
- Modify: `ipc/types.ts` (`IpcOcrText` payload, ~line 224)
- Modify: `main/src/vision/WindowsOcr.ts` (`ExpeditionOcrResult`, `ocrExpeditionPanel` return; the bridge's `engineLanguage` is read from `result` but dropped today)
- Modify: `main/src/shortcuts/Shortcuts.ts` (`runOcrAndReply`, ~lines 351-417: the non-win32 return, the OCR `.catch`, the screenshot `catch`)

**Interfaces:**
- Produces: `IpcOcrText` payload gains `error?: string` and `engineLanguage?: string`.
- Produces: `export function ocrErrorMessage(e: unknown): string` in `ocr-error.ts`.

- [x] **Step 1: Write the failing tests** in `main/specs/shortcuts/ocr-error.test.ts`:
  - `ocrErrorMessage(new Error("No OCR engine available ... Optical character recognition."))` returns the message without an `Error: ` prefix, unchanged otherwise.
  - `ocrErrorMessage("plain string")` → `"plain string"`; `ocrErrorMessage(undefined)` → `"Unknown OCR error"`.
  - Whitespace and newlines collapse to single spaces; a 2000-char message is cut to at most 300 chars ending in `…`.
- [x] **Step 2: Run** `cd main && npx --no -- vitest run specs/shortcuts/ocr-error.test.ts` — expect FAIL (module not found).
- [x] **Step 3: Implement** `ocrErrorMessage` (limit 300 chars, named constant with a why-comment).
- [x] **Step 4: Run** the test — expect PASS.
- [x] **Step 5: Wire it.** Add the two optional fields to `IpcOcrText` with a comment (why: a failed press used to produce no reply, so the widget stayed silent and a missing OCR language pack — FINDINGS W8 — was invisible; also keeps "every request gets exactly one answer"). `ocrExpeditionPanel` returns `engineLanguage` (string, may be undefined). In `runOcrAndReply`, every failure path (non-win32, screenshot throw, OCR reject) still logs as now AND sends `MAIN->CLIENT::ocr-text` with `{ target, pressTime, ocrTime: 0, paragraphs: [], rows: [], error: ocrErrorMessage(e) }`; the success reply adds `engineLanguage`. Do not touch the rune call or the timing.
- [x] **Step 6: Verify** `cd main && npx --no -- tsc --noEmit && npx --no -- vitest run && npm run lint` and `cd renderer && npx --no -- vue-tsc --noEmit` — all pass.
- [x] **Step 7: Commit** `ocr-error.ts`, its test, `ipc/types.ts`, `WindowsOcr.ts`, `Shortcuts.ts`. Message explains why (W8; exactly-one-answer).

### Task 2: The widget shows an OCR error; the last status is kept for settings

**Files:**
- Create: `renderer/src/web/expedition-check/scan-status.ts`
- Test: `renderer/specs/expedition-check/scan-status.test.ts`
- Modify: `renderer/src/web/expedition-check/WidgetExpedition.vue` (template top ~lines 4-40; `Host.onEvent("MAIN->CLIENT::ocr-text")` ~line 788)
- Modify: `renderer/public/data/en/app_i18n.json` (`ocr_failed`: `"OCR failed: {0}"`)

**Interfaces:**
- Consumes: `error?`, `engineLanguage?` on the ocr-text payload (Task 1).
- Produces, in `scan-status.ts`:
  ```ts
  export interface OcrStatus { language?: string; error?: string; at: number }
  export const ocrStatus: ShallowRef<OcrStatus | null>   // module-level, shared with settings
  export function nextOcrStatus(prev: OcrStatus | null,
    reply: { skipped?: boolean; error?: string; engineLanguage?: string },
    now: number): OcrStatus | null
  ```
  `nextOcrStatus` is pure; the widget does `ocrStatus.value = nextOcrStatus(ocrStatus.value, e, Date.now())`.

- [x] **Step 1: Write the failing tests:**
  - skipped reply → returns `prev` unchanged (same object), including when `prev` has an error.
  - error reply → `{ error, language: prev?.language, at: now }` (language survives so settings can still name it).
  - success reply with language → `{ language, error: undefined, at: now }` (clears a previous error).
  - success reply without language → keeps `prev.language`, clears error.
- [x] **Step 2: Run** `cd renderer && npx --no -- vitest run specs/expedition-check/scan-status.test.ts` — expect FAIL.
- [x] **Step 3: Implement** `nextOcrStatus` and `ocrStatus`.
- [x] **Step 4: Run** — expect PASS.
- [x] **Step 5: Wire the widget.** In the ocr-text handler, after the `fromPoll`/`pollSentAt` lines and before `if (e.skipped) return;`, update `ocrStatus`. Then, if `e.error`: do not touch `panelOpen`/`rawRows`/`emptyPollCount` (an error is not evidence the panel closed) and return. In the template, an error state ranks above the others while `ocrStatus.value?.error` is set: render it whenever the region is set (also during click-through play — the player must see that the check is broken, and it clears on the next good scan), as `t(":ocr_failed", [error])` in the same `widget-default-style p-3` box, text wrapping allowed, max width ~28rem.
- [x] **Step 6: Verify** renderer `vue-tsc --noEmit`, `vitest run`, `npm run lint` — pass.
- [x] **Step 7: Commit.**

Group 1 ends: push, PR into `feat/expedition-refactor`, review, merge `--merge`.

---

## Group 2 — branch `feat/expedition-empty-reasons`

### Task 3: "Found nothing" says why; the too-wide hint

**Files:**
- Modify: `renderer/src/web/expedition-check/scan-status.ts`
- Test: `renderer/specs/expedition-check/scan-status.test.ts`
- Modify: `WidgetExpedition.vue` (the `:no_data` box ~line 37; the rows block ~line 45; `closePanel`; the `expedition-runes` handler ~line 861)
- Modify: `app_i18n.json`: replace `no_data` usage with `no_text` ("No text in the capture region - is it over the Combinations panel?") and `no_reward_rows` ("Text found, but no reward rows - is the region over the Combinations panel's reward column?"); add `runes_none` ("Prices found but no rune rows - the region may be too wide. Draw it loosely around the panel with plain background to its right."). Keep `no_data` in the JSON if anything else reads it; otherwise remove.

**Interfaces:**
- Produces:
  ```ts
  export type EmptyReason = "no-text" | "no-reward-rows"
  export function emptyReason(lineCount: number): EmptyReason   // 0 → "no-text", else "no-reward-rows"
  export function showTooWideHint(o: { trackRunes: boolean; pricedRows: number;
    runeReplyRows: number | null }): boolean
  ```
  `runeReplyRows` is `null` until a rune reply arrives for the current panel.

- [x] **Step 1: Failing tests:** `emptyReason(0) === "no-text"`, `emptyReason(3) === "no-reward-rows"`; `showTooWideHint` true only for `{ trackRunes: true, pricedRows: 2, runeReplyRows: 0 }`; false for trackRunes false, for `runeReplyRows: null`, for `pricedRows: 0`, for `runeReplyRows: 1`.
- [x] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [x] **Step 5: Wire.** Keep the OCR line count of the last non-confirming hotkey reply (`lastEmptyLineCount`, set where `flashScanAck()` is called) and render `t(emptyReason(...) === "no-text" ? ":no_text" : ":no_reward_rows")` in place of `:no_data`. Add a `runeReplyRows` ref: set to `e.rows.length` in the runes handler (after its existing guards), reset to `null` in `closePanel` and when `trackRunes` turns off. Under the positioned rows, when `showTooWideHint(...)` with `pricedRows = rows.value.filter(r => r.priceText !== "?").length`, render `t(":runes_none")` as a small `text-xs text-gray-500` line below the rows block (not inside the absolute-positioned area). Display only; no detection is requested.
- [x] **Step 6: Verify** renderer typecheck, tests, lint. **Step 7: Commit.**

Group 2 ends: PR, review, merge `--merge`.

---

## Group 3 — branch `feat/expedition-setup-tips`

### Task 4: Setup tips and OCR status in the settings panel

**Files:**
- Modify: `renderer/src/web/expedition-check/settings-expedition.vue` (under the `region_notice` line ~6)
- Modify: `scan-status.ts` + its test
- Modify: `app_i18n.json`: `setup_tips` as three keys `setup_tip_1..3`:
  1. "Draw the box loosely around the Combinations panel's reward column; extra room is fine."
  2. "Keep plain, dark or bright background to the right of the panel inside the box - busy scenery there hides the panel's edge from rune tracking."
  3. "Prices but no rune rows? The box is probably too wide - shrink it toward the panel."
  plus `ocr_status_ok` ("OCR: {0}"), `ocr_status_failed` ("OCR failed: {0}"), `ocr_status_unknown` ("OCR: not run yet - press the hotkey once with the panel open").

**Interfaces:**
- Consumes: `ocrStatus` (Task 2).
- Produces: `export function ocrStatusLine(s: OcrStatus | null): { key: "ocr_status_ok" | "ocr_status_failed" | "ocr_status_unknown"; arg?: string }`.

- [x] **Step 1: Failing tests** for `ocrStatusLine`: null → unknown; `{ error: "x" }` → failed/"x" (error wins over language); `{ language: "English" }` → ok/"English"; `{}` (success without a language) → unknown.
- [x] **Step 2: Run** — FAIL. **Step 3: Implement.** **Step 4: Run** — PASS.
- [x] **Step 5: Render** the three tips as a short list (`text-xs text-gray-500`) and the status line below them (red-ish class on failure, matching existing settings styling). Update `guides/expedition-price-check.md` step 3 to mention the tips now live in settings; keep the guide's text otherwise.
- [x] **Step 6: Verify** renderer typecheck, tests, lint. **Step 7: Commit.**

### Task 5: Docs

**Files:** `notes/expedition/FINDINGS.md`, `ROADMAP.md`, `CLAUDE.md` (only if a statement there becomes wrong).

- [x] **Step 1:** FINDINGS: B13, B14 → "fixed (PR #75); verified in game by the owner 2026-12-11". W8 → fixed (PR numbers), with "not verified in game: no machine without the pack was tried". R32 → add that the settings tip and the zero-rune-rows hint now point the player at it; still open. R7 unchanged.
- [x] **Step 2:** ROADMAP §4: add "Speed up the OCR press (owner, 2026-12-11) — later; measure first". §17: record the decision — static tips in Expedition settings (this plan); walkthrough/help button deferred until the static tips prove too little.
- [x] **Step 3: Commit** docs-only (one line plus the reasoning for §17).

Group 3 ends: PR, review, merge `--merge`.

---

## After the groups

- [x] Portable test build into `W:\outbox` per RELEASING.md "Checking OpenCV in a packaged build": renderer build, `cd main && node build/script.mjs --prod` (bundle into `main/dist` first; don't delete `main/dist` before packaging), then the portable target. Name it `…-setuphelp`.
- [x] **Commit history of the Expedition refactor (owner, 2026-12-11).** Done: owner agreed to rewrite; `feat/expedition-refactor-condensed` holds 11 feature commits with a tree identical to `feat/expedition-refactor` at e85f18d9, which stays for now. Sub-PRs squash-merge from now on (CLAUDE.md, Branches). `feat/expedition-refactor` is 135 commits ahead of `main --` (37 first-parent). That is noise: a developer wants to see which commits added whole features. Before the RC PR, propose how to group new functionality into fewer commits, e.g. one commit per feature with the reasoning kept in its message, or squash-merging sub-PRs from now on. Two conflicts the owner must decide: it means rewriting pushed history, which needs the owner's OK; and CLAUDE.md asks for release PRs as merge commits "so the per-commit reasoning survives". Bring a proposal and wait for the owner's go; don't rewrite anything yet.
- [x] Tell the owner what to try in game: a scan with the region over empty ground (no-text message), with the region too wide and runes on (hint), the settings tips and OCR line. Say what was not verified (missing-language-pack message: only by unit test).
