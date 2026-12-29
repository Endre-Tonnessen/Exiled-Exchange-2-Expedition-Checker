// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Dragging a rune between the rows of the ratings tab. A drag that is given up, or a plain
// click, must never move a rune, and nothing may keep listening afterwards.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createApp, defineComponent, h } from "vue";
import { useRuneDrag } from "@/web/expedition-check/rune-drag";

let unmount = () => {};

function mount() {
  const onDrop = vi.fn();
  let drag!: ReturnType<typeof useRuneDrag>;
  const app = createApp(
    defineComponent({
      setup() {
        drag = useRuneDrag(onDrop);
        return () =>
          h("div", [
            h("div", { "data-group": "great" }, [
              h("span", {
                id: "rune",
                onMousedown: (e: MouseEvent) => drag.start("fire", e),
              }),
            ]),
            h("div", { "data-group": "poor" }, [h("span", { id: "other" })]),
            h("p", { id: "outside" }),
          ]);
      },
    }),
  );
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  app.mount(el);
  unmount = () => {
    app.unmount();
    unmount = () => {};
  };
  return { onDrop, drag };
}

afterEach(() => {
  unmount();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function mouse(type: string, id: string, x = 0, more: MouseEventInit = {}) {
  document.getElementById(id)!.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      clientX: x,
      clientY: 0,
      buttons: 1,
      button: 0,
      ...more,
    }),
  );
}

const poor = () => document.querySelector('[data-group="poor"]') as HTMLElement;

describe("dragging a rune", () => {
  it("is not started by a move of 3 px", () => {
    const { onDrop, drag } = mount();
    mouse("mousedown", "rune");
    mouse("mousemove", "rune", 3);
    expect(drag.dragged.value).toBeNull();
    mouse("mouseup", "other", 3, { buttons: 0 });
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("follows the pointer and drops once, on the row under it", () => {
    const { onDrop, drag } = mount();
    mouse("mousedown", "rune");
    mouse("mousemove", "rune", 4);
    expect(drag.dragged.value).toBe("fire");
    expect(drag.over.value).toBe("great");
    mouse("mousemove", "other", 40);
    expect(drag.over.value).toBe("poor");
    expect(drag.position.value).toEqual({ x: 40, y: 0 });
    mouse("mousemove", "outside", 60);
    expect(drag.over.value).toBeNull();
    mouse("mouseup", "other", 40, { buttons: 0 });
    expect(onDrop.mock.calls).toEqual([["fire", "poor"]]);
    expect(drag.dragged.value).toBeNull();
    expect(drag.over.value).toBeNull();
    mouse("mouseup", "other", 40, { buttons: 0 });
    expect(onDrop).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "mouseup outside a row",
      () => mouse("mouseup", "outside", 40, { buttons: 0 }),
    ],
    [
      "Escape",
      () =>
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        ),
    ],
    ["the window losing focus", () => window.dispatchEvent(new Event("blur"))],
    [
      "a button released unseen",
      () => mouse("mousemove", "other", 50, { buttons: 0 }),
    ],
    ["the tab closing", () => unmount()],
  ])("ends without a drop on %s", (_, end) => {
    const { onDrop, drag } = mount();
    const other = () => document.getElementById("other");
    mouse("mousedown", "rune");
    mouse("mousemove", "other", 40);
    const row = poor();
    end();
    expect(drag.dragged.value).toBeNull();
    expect(drag.over.value).toBeNull();
    // Unmounted, the row is gone: hang it back to show that nothing listens any more.
    if (!other()) document.body.append(row);
    mouse("mousemove", "other", 45);
    mouse("mouseup", "other", 45, { buttons: 0 });
    expect(onDrop).not.toHaveBeenCalled();
    expect(drag.dragged.value).toBeNull();
  });

  it("takes the left button only", () => {
    const { onDrop, drag } = mount();
    mouse("mousedown", "rune", 0, { button: 2, buttons: 2 });
    mouse("mousemove", "other", 40, { buttons: 2 });
    mouse("mouseup", "other", 40, { button: 2, buttons: 0 });
    expect(drag.dragged.value).toBeNull();
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("goes on when another button is clicked on the way", () => {
    const { onDrop, drag } = mount();
    mouse("mousedown", "rune");
    mouse("mousemove", "other", 40);
    mouse("mouseup", "other", 40, { button: 2, buttons: 1 });
    expect(onDrop).not.toHaveBeenCalled();
    expect(drag.dragged.value).toBe("fire");
    mouse("mouseup", "other", 40, { buttons: 0 });
    expect(onDrop.mock.calls).toEqual([["fire", "poor"]]);
  });

  it("lets the pressed mouse take the focus from the name field", () => {
    mount();
    const e = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    document.getElementById("rune")!.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });

  it("leaves no listener behind", () => {
    const added: string[] = [];
    const removed: string[] = [];
    for (const target of [document, window]) {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      vi.spyOn(target, "addEventListener").mockImplementation(
        (name: string, cb: EventListenerOrEventListenerObject) => {
          added.push(name);
          add(name, cb);
        },
      );
      vi.spyOn(target, "removeEventListener").mockImplementation(
        (name: string, cb: EventListenerOrEventListenerObject) => {
          removed.push(name);
          remove(name, cb);
        },
      );
    }
    mount();
    added.length = 0;
    mouse("mousedown", "rune");
    mouse("mousemove", "other", 40);
    mouse("mouseup", "other", 40, { buttons: 0 });
    expect(added.length).toBeGreaterThan(0);
    expect(removed.sort()).toEqual(expect.arrayContaining(added.sort()));
  });
});
