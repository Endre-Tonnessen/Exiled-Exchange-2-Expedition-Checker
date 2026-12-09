// Tests for dragging a widget by its background (ROADMAP §16).
// The event handling needs a DOM, which this vitest setup doesn't have; it is
// checked by hand, see notes/plans/2026-12-09-drag-widgets.md "Review Focus".
import { describe, expect, it } from "vitest";
import { isPastThreshold, movedAnchor } from "@/web/overlay/background-drag";

describe("movedAnchor", () => {
  it("shifts by the delta as a percentage of the viewport", () => {
    expect(
      movedAnchor({ x: 50, y: 50 }, 192, -108, { w: 1920, h: 1080 }),
    ).toEqual({ x: 60, y: 40 });
  });

  it("clamps to the window", () => {
    expect(
      movedAnchor({ x: 95, y: 2 }, 400, -100, { w: 1920, h: 1080 }),
    ).toEqual({ x: 100, y: 0 });
  });
});

describe("isPastThreshold", () => {
  it("ignores jitter under 4 px", () => {
    expect(isPastThreshold(3, 0)).toBe(false);
  });

  it("counts diagonal distance", () => {
    expect(isPastThreshold(3, 3)).toBe(true);
  });
});
