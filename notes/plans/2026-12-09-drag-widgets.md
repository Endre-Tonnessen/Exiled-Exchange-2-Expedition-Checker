# Drag Widgets by Background Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drag any movable overlay widget by pressing on its background.

**Architecture:** A fork file `background-drag.ts` holds the drag; upstream's
`Widget.vue` calls it from one `@mousedown` on its widget box, gated on
`moveHandles !== 'none'` and not in Move mode. The anchor's x/y move by the mouse
delta; `anchor.pos` and the config format are untouched.

**Tech Stack:** Vue 3, TypeScript, vitest (node environment, no DOM).

**Spec:** `notes/specs/2026-12-09-drag-widgets-design.md`

## Global Constraints

- Branch `feat/drag-widgets` off `feat/0.16.3-tonna.1`; PR back into it.
- No widget file changes; upstream `Widget.vue` diff stays a few lines.
- Threshold 4 px; anchor x/y clamped to 0–100; `anchor.pos` never changed by a drag.
- No-drag selector: `button, input, textarea, select, a, label, [contenteditable], [data-no-drag]`.
- No `Co-Authored-By` or agent attribution in commits or PRs (CLAUDE.md).

## Review Focus

1. Mouse released over a different element than pressed: no click fires, so the
   click-swallowing listener must not linger and eat the next real click.
2. Pressing a scrollbar (Notepad, Quest tracker, Stash search, Library) must scroll,
   not drag.
3. In Move mode the mover handles' mousedown bubbles to the widget box: background
   drag must be off there.
4. Button released outside the window (browser mode): the next `mousemove` with
   `buttons === 0` ends the drag, so it doesn't stick to the cursor.
5. Notepad textarea and Stash search inputs: typing, caret placement and text
   selection still work.

None of these is reachable from the DOM-less vitest; each is a manual check in
Task 2, Step 4.

---

### Task 1: `background-drag.ts`

**Files:**
- Create: `renderer/src/web/overlay/background-drag.ts`
- Test: `renderer/specs/overlay/background-drag.test.ts`

**Interfaces:**
- Produces:
  - `DRAG_THRESHOLD_PX = 4`
  - `movedAnchor(start: { x: number; y: number }, dx: number, dy: number, viewport: { w: number; h: number }): { x: number; y: number }` — pure, percent, clamped 0–100
  - `isPastThreshold(dx: number, dy: number): boolean` — `Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX`
  - `startBackgroundDrag(e: MouseEvent, anchor: Anchor): void` (`Anchor` from `./widgets`)

- [ ] **Step 1: Write the failing tests**

```ts
describe("movedAnchor", () => {
  it("shifts by the delta as a percentage of the viewport", () => {
    expect(movedAnchor({ x: 50, y: 50 }, 192, -108, { w: 1920, h: 1080 }))
      .toEqual({ x: 60, y: 40 });
  });
  it("clamps to the window", () => {
    expect(movedAnchor({ x: 95, y: 2 }, 400, -100, { w: 1920, h: 1080 }))
      .toEqual({ x: 100, y: 0 });
  });
});
describe("isPastThreshold", () => {
  it("ignores jitter under 4 px", () => expect(isPastThreshold(3, 0)).toBe(false));
  it("counts diagonal distance", () => expect(isPastThreshold(3, 3)).toBe(true));
});
```

- [ ] **Step 2: Run to see them fail**

Run: `cd renderer && npx --no -- vitest run specs/overlay/background-drag.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement the module**

`startBackgroundDrag` returns early unless `e.button === 0`, the target is not inside
the no-drag selector, and the press is not on the target's scrollbar
(`e.offsetX >= target.clientWidth || e.offsetY >= target.clientHeight`). Then
`e.preventDefault()` (no text selection, no native image drag), remember
`clientX/Y` and `{x, y}` of the anchor, and listen on `document`:
- `mousemove`: if `e.buttons === 0` end; once `isPastThreshold`, mark dragged and set
  `document.body.style.cursor = "move"`; while dragged, assign `movedAnchor(...)`'s
  x/y to the anchor using `window.innerWidth/innerHeight`.
- `mouseup`: end.
- end: remove both listeners, clear the cursor; if dragged, add a capture-phase
  `click` listener on `window` that calls `stopPropagation()` + `preventDefault()`,
  removed after the click or by `setTimeout(…, 0)`, whichever first (Review Focus 1).

Comment the why at the top, matching `keep-one-copy.ts`: ROADMAP §16 and the spec path.

- [ ] **Step 4: Run tests — PASS**

- [ ] **Step 5: Commit** — `git add` both files; message: "Overlay: drag logic for moving widgets by their background".

### Task 2: Wire into `Widget.vue`, record it, check by hand

**Files:**
- Modify: `renderer/src/web/overlay/Widget.vue` (the `.widget` div, line 3; setup return)
- Modify: `LOCAL_DIVERGENCE.md` (new row `### 12. Drag widgets by their background`)
- Modify: `ROADMAP.md` §16 (status line pointing at the spec; built, not yet in game)

**Interfaces:**
- Consumes: `startBackgroundDrag(e, anchor)` from Task 1.

- [ ] **Step 1: Hook it up.** On the `.widget` div:
  `@mousedown="!isMoving && moveHandles !== 'none' && startBackgroundDrag($event, config.anchor)"`;
  import and return `startBackgroundDrag` from setup. The outer `handleMouseDown`
  (bring to top) stays as is.

- [ ] **Step 2: Ledger row.** Files: `Widget.vue` (one `@mousedown` + import) and the
  fork file `background-drag.ts`. Drop it when: never (fork feature) unless upstream
  ships its own drag. Careful: on a conflict in `Widget.vue`, re-add the one handler
  on upstream's widget box.

- [ ] **Step 3: Verify.** `cd renderer && npx --no -- vue-tsc --noEmit && npm run lint && npx --no -- vitest run`.
  Expected: typecheck and lint clean; tests as baseline (583+4 passed, 2 skipped, the
  known `augment.test.ts` BFS failure only).

- [ ] **Step 4: Browser mode by hand** (run-app skill, tray → Open in Browser, or
  `http://127.0.0.1:8584`). For each of Expedition, Quest tracker, Stash search, Item
  search, Notepad, Timer, XP tracker, Library, Image strip, widget menu: drag by
  background moves it; its buttons still click; no click fires after a drag. Plus the
  five Review Focus checks. Reload: position kept. Item check and Delve grid don't drag.
  Move mode still works.

- [ ] **Step 5: Commit** — Widget.vue, LOCAL_DIVERGENCE.md, ROADMAP.md, the spec and
  this plan; message with the reasoning (opt-out via `moveHandles`, fork file to keep
  the upstream diff small).

### Task 3: In-game build and PR

- [ ] **Step 1:** Build the portable .exe per `RELEASING.md` "Building locally"
  (unpack winCodeSign without darwin first); copy it to `W:\outbox\`.
- [ ] **Step 2:** Push `feat/drag-widgets`; `gh pr create --base feat/0.16.3-tonna.1`.
  Don't merge until the owner has tried it in game.
