# Drag widgets by their background — design

Approved by the owner 2026-12-09. Implements ROADMAP §16.

## Why

Moving a widget takes four steps today: open its actions, press Move, drag a handle,
press Move again. The owner wants to move any widget like a normal window: press on
an empty part of it (usually its top) and drag.

## Goals

- Every widget that can move today can be dragged by its background while the
  overlay is active.
- Buttons, inputs, scrollbars and other controls keep working exactly as before.
- Widgets decide for themselves: the switch is the existing `moveHandles` prop.

## Non-goals

- Settings and Price check: they aren't `Widget`s (Settings is a fixed window; Price
  check is docked to the stash/inventory side). Possible later.
- Item check (follows the cursor) and Delve grid (PoE 1, aligned to the game grid):
  both already have `move-handles="none"`, so they stay put.
- Changing the Move button. It stays for choosing the anchor corner (which way a
  widget grows); to be revisited after this ships.

## Approaches

- **A. On by default, opt out (chosen).** Drag is on for every widget whose
  `moveHandles` isn't `"none"`; a sub-area opts out with `data-no-drag`. One upstream
  file touched by a few lines; no widget file changes.
- B. Opt in with a new `draggable` prop on each widget: ~10 upstream widget files
  change, each a merge hazard, for no gain.
- C. Each widget marks an explicit grab area: precise, but Timer, the menu bar and
  Image strip have no title row to mark, so each needs designing.

## Design

- Logic in a fork file, `renderer/src/web/overlay/background-drag.ts`. `Widget.vue`
  gets one `@mousedown` on its widget box calling it, so the upstream diff is a few
  lines; recorded in `LOCAL_DIVERGENCE.md`.
- A drag starts on a left-button press, not in Move mode, and not on `button`,
  `input`, `textarea`, `select`, `a`, `label`, `[contenteditable]`, `[data-no-drag]`
  or a scrollbar.
- It begins after 4 px of movement, so a plain press is still a click. The anchor's
  x/y shift by the mouse delta as a percentage of the window, clamped to 0–100;
  `anchor.pos` is unchanged, so the saved format is unchanged.
- After a real drag, the click that follows is swallowed.
- Pressing a widget's background never starts a text selection (owner's call
  accepted: overlay text isn't copied). Inputs and textareas are unaffected.
- The cursor turns to `move` only while dragging (builder's call: a move cursor over
  every widget is noise).

## Testing

Unit tests for the pure parts (position maths, threshold). The renderer's vitest
runs without a DOM, so the event handling is checked by hand in browser mode, every
widget, then in game from a portable .exe.

**Manual checks** (cases the tests can't reach, most likely to bite first):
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
