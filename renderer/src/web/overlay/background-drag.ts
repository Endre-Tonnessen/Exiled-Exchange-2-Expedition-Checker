// Drag a widget by its background, like a window by its title bar (ROADMAP §16).
// A fork file, so upstream's Widget.vue only gains the one @mousedown that calls
// it. Design: notes/specs/2026-12-09-drag-widgets-design.md.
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

// An anchor pos is <t|c|b><l|c|r>; each letter as a fraction across the widget.
const FRACTION: Record<string, number> = { t: 0, l: 0, c: 0.5, b: 1, r: 1 };

// The allowed pin closest to the widget's centre, both in screen fractions: a
// widget in the bottom-right quarter pins bottom-right and grows up and left,
// away from the edges, instead of being squeezed against them.
export function nearestPin(
  pins: string[],
  centre: { x: number; y: number },
): string {
  const dist = (p: string) =>
    (FRACTION[p[1]] - centre.x) ** 2 + (FRACTION[p[0]] - centre.y) ** 2;
  return pins.reduce((best, p) => (dist(p) < dist(best) ? p : best));
}

export function pinPoint(
  pos: string,
  rect: { left: number; top: number; right: number; bottom: number },
  viewport: { w: number; h: number },
): { x: number; y: number } {
  const at = (from: number, to: number, f: number) => from + (to - from) * f;
  return {
    x: (at(rect.left, rect.right, FRACTION[pos[1]]) * 100) / viewport.w,
    y: (at(rect.top, rect.bottom, FRACTION[pos[0]]) * 100) / viewport.h,
  };
}

// `pins` are the anchor positions the widget allows; with them, the drag ends
// by re-pinning to the nearest one without moving the widget on screen.
export function startBackgroundDrag(
  e: MouseEvent,
  anchor: Anchor,
  pins?: string[],
): void {
  const box = e.currentTarget as HTMLElement;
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
    if (pins?.length) {
      const rect = box.getBoundingClientRect();
      const viewport = { w: window.innerWidth, h: window.innerHeight };
      const pos = nearestPin(pins, {
        x: (rect.left + rect.right) / 2 / viewport.w,
        y: (rect.top + rect.bottom) / 2 / viewport.h,
      });
      Object.assign(anchor, { pos, ...pinPoint(pos, rect, viewport) });
    }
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
