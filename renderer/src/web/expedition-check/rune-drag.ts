// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Dragging a rune from one group's row to another, with plain mouse events. Not the browser's
// own drag and drop: nothing shows that it works in the see-through overlay window, it can't be
// tested here, and both lists the app drags already turn it off (`force-fallback`).
//
// Tried 2026-12-29 in browser mode (headless Edge, input sent through CDP): a drag to a row
// moved the rune; releasing outside the rows or outside the page, and Escape, moved nothing.
// Not tried in the overlay window: it could not be driven in the DevVM.

import { onBeforeUnmount, ref } from "vue";
import { toGroup, type RuneGroup } from "./rune-groups";

/** A click shakes by a pixel or two; this far it is a drag. */
const START_AFTER_PX = 4;

export function useRuneDrag(
  onDrop: (runeId: string, group: RuneGroup) => void,
) {
  const dragged = ref<string | null>(null);
  const over = ref<RuneGroup | null>(null);
  const position = ref({ x: 0, y: 0 });
  let pressed: { runeId: string; x: number; y: number } | null = null;

  const rowOf = (target: EventTarget | null) =>
    toGroup(
      (target as Element | null)
        ?.closest?.("[data-group]")
        ?.getAttribute("data-group"),
    );

  function move(e: MouseEvent) {
    if (!pressed) return;
    // Released where the page couldn't see it: without this the rune would stick to the pointer.
    if (e.buttons === 0) return end();
    if (!dragged.value) {
      if (
        Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) <
        START_AFTER_PX
      )
        return;
      dragged.value = pressed.runeId;
    }
    position.value = { x: e.clientX, y: e.clientY };
    over.value = rowOf(e.target);
  }

  function up(e: MouseEvent) {
    // Another button, clicked while the left one still holds the rune.
    if (e.button !== 0) return;
    const runeId = dragged.value;
    const group = rowOf(e.target);
    end();
    if (runeId && group) onDrop(runeId, group);
  }

  function key(e: KeyboardEvent) {
    if (e.key === "Escape") end();
  }

  function end() {
    pressed = null;
    dragged.value = null;
    over.value = null;
    document.removeEventListener("mousemove", move);
    document.removeEventListener("mouseup", up);
    document.removeEventListener("keydown", key);
    // Over the game Escape closes the overlay and never reaches the page; losing focus does.
    window.removeEventListener("blur", end);
  }

  /** On mousedown. No preventDefault: it would keep the name field from losing focus. */
  function start(runeId: string, e: MouseEvent) {
    if (e.button !== 0) return;
    end();
    pressed = { runeId, x: e.clientX, y: e.clientY };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
    document.addEventListener("keydown", key);
    window.addEventListener("blur", end);
  }

  onBeforeUnmount(end);

  return { dragged, over, position, start };
}
