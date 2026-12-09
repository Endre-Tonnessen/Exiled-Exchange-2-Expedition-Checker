// @vitest-environment happy-dom
// Tests for dragging a widget by its background (ROADMAP §16).
// happy-dom has no layout, so the scrollbar check (which reads element sizes)
// stays a manual check; see notes/specs/2026-12-09-drag-widgets-design.md "Manual checks".
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  isPastThreshold,
  movedAnchor,
  startBackgroundDrag,
} from "@/web/overlay/background-drag";
import type { Anchor } from "@/web/overlay/widgets";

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

describe("startBackgroundDrag", () => {
  let anchor: Anchor;
  let clicked: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="widget">
        <span id="text">Act 1</span>
        <button id="button">Hide</button>
        <div data-no-drag><span id="opted-out">list</span></div>
      </div>`;
    anchor = { pos: "tl", x: 10, y: 20 };
    clicked = vi.fn();
    const widget = document.getElementById("widget")!;
    widget.addEventListener("mousedown", (e) => startBackgroundDrag(e, anchor));
    widget.addEventListener("click", clicked);
  });

  // A drag leaves its click swallower up until the next tick; don't let it leak
  // into the next test.
  afterEach(() => new Promise((resolve) => setTimeout(resolve)));

  const el = (id: string) => document.getElementById(id)!;
  const press = (id: string, x = 100, y = 100) =>
    el(id).dispatchEvent(
      new MouseEvent("mousedown", {
        bubbles: true,
        button: 0,
        clientX: x,
        clientY: y,
      }),
    );
  const move = (x: number, y: number, buttons = 1) =>
    document.dispatchEvent(
      new MouseEvent("mousemove", { clientX: x, clientY: y, buttons }),
    );
  const release = () => document.dispatchEvent(new MouseEvent("mouseup"));
  const click = (id: string) =>
    el(id).dispatchEvent(new MouseEvent("click", { bubbles: true }));

  it("moves the anchor by the mouse delta and keeps its corner", () => {
    press("text");
    move(100 + window.innerWidth / 10, 100 - window.innerHeight / 10);
    release();
    expect(anchor).toEqual({ pos: "tl", x: 20, y: 10 });
  });

  it.each(["button", "opted-out"])("doesn't drag from #%s", (id) => {
    press(id);
    move(300, 300);
    release();
    expect(anchor).toMatchObject({ x: 10, y: 20 });
  });

  it("treats a press that moves under the threshold as a click", () => {
    press("text");
    move(103, 100);
    release();
    click("text");
    expect(anchor).toMatchObject({ x: 10, y: 20 });
    expect(clicked).toHaveBeenCalledOnce();
  });

  it("swallows only the click that ends a drag", async () => {
    press("text");
    move(300, 300);
    release();
    click("text");
    expect(clicked).not.toHaveBeenCalled();

    // Released over another element: no click came, so a later one must work.
    press("text");
    move(400, 400);
    release();
    await new Promise((resolve) => setTimeout(resolve));
    click("button");
    expect(clicked).toHaveBeenCalledOnce();
  });

  it("ends the drag when the button was released outside the window", () => {
    press("text");
    move(300, 300);
    const after = { ...anchor };
    move(500, 500, 0);
    move(600, 600);
    expect(anchor).toEqual(after);
  });
});
