// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Drag a widget by its background, like a window by its title bar (ROADMAP §16).
// A fork file, so upstream's Widget.vue only gains the one @mousedown that calls
// it. Design and manual checks: ROADMAP.md §16.
import type { Anchor } from "./widgets";

export const DRAG_THRESHOLD_PX = 4;

// Pressing any of these keeps its own behaviour; `data-no-drag` lets a widget
// opt a sub-area out without touching this file.
const NO_DRAG =
  "button, input, textarea, select, a, label, [contenteditable], [data-no-drag]";

const clamp = (v: number) => Math.min(Math.max(v, 0), 100);

export function movedAnchor(
  start: { x: number; y: number },
  dx: number,
  dy: number,
  viewport: { w: number; h: number },
): { x: number; y: number } {
  return {
    x: clamp(start.x + (dx * 100) / viewport.w),
    y: clamp(start.y + (dy * 100) / viewport.h),
  };
}

export function isPastThreshold(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
}

export function startBackgroundDrag(e: MouseEvent, anchor: Anchor): void {
  const target = e.target as HTMLElement;
  if (e.button !== 0 || target.closest(NO_DRAG)) return;
  // offsetX/Y run past clientWidth/Height only on the element's scrollbar.
  // Inline elements (a <span> of text) report a clientWidth of 0: skip them.
  if (
    target.clientWidth > 0 &&
    (e.offsetX >= target.clientWidth || e.offsetY >= target.clientHeight)
  ) {
    return;
  }
  // Stops text selection and the browser's native image drag.
  e.preventDefault();

  const from = { x: e.clientX, y: e.clientY };
  const start = { x: anchor.x, y: anchor.y };
  let dragged = false;

  function move(e: MouseEvent) {
    // Released outside the window: no mouseup reached us.
    if (e.buttons === 0) return end();
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (!dragged && !isPastThreshold(dx, dy)) return;
    dragged = true;
    document.body.style.cursor = "move";
    const pos = movedAnchor(start, dx, dy, {
      w: window.innerWidth,
      h: window.innerHeight,
    });
    anchor.x = pos.x;
    anchor.y = pos.y;
  }

  function end() {
    document.removeEventListener("mousemove", move);
    document.removeEventListener("mouseup", end);
    document.body.style.cursor = "";
    if (!dragged) return;
    // The click that follows a drag isn't one. It fires right after mouseup only
    // if press and release hit the same element, so don't let the swallower
    // linger and eat a later, real click.
    const swallow = (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() =>
      window.removeEventListener("click", swallow, { capture: true }),
    );
  }

  document.addEventListener("mousemove", move);
  document.addEventListener("mouseup", end);
}
