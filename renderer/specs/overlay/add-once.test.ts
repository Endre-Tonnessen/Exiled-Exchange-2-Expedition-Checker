// The rules of the "add once" widget kind. The same rules in the running overlay:
// specs/mounted/add-once.test.ts.
import { describe, expect, it } from "vitest";
import { OFF_FLAG, isOff, turnOff, turnOn } from "@/web/overlay/add-once";
import type { Widget, WidgetSpec } from "@/web/overlay/widgets";

const spec: WidgetSpec = { type: "tool", instances: "multi", addOnce: true };
const ordinary: WidgetSpec = { type: "tool", instances: "multi" };

const tool = (wmId = 7, more = {}) =>
  ({
    wmId,
    wmType: "tool",
    wmTitle: "",
    wmWants: "show",
    wmZorder: 4,
    wmFlags: ["hide-on-blur"],
    hotkey: null,
    fromANewerVersion: { a: [1] },
    ...more,
  }) as Widget;
const other = { ...tool(1), wmType: "timer" };

describe("turning off and on", () => {
  it("keeps every setting, unknown ones included", () => {
    const widget = tool();
    expect(turnOff([other, widget], 7, spec)).toBe(true);
    expect(isOff(widget)).toBe(true);
    expect(widget.wmWants).toBe("hide");
    expect(widget.wmFlags).toContain("menu::skip");

    expect(turnOn([other, widget], "tool", spec)).toEqual({
      widget,
      wasOff: true,
    });
    expect(isOff(widget)).toBe(false);
    expect(widget).toEqual({ ...tool(), wmWants: "hide" });
  });

  it("twice off leaves each flag once", () => {
    const widget = tool();
    turnOff([widget], 7, spec);
    turnOff([widget], 7, spec);
    expect([...widget.wmFlags].sort()).toEqual([
      "hide-on-blur",
      "menu::skip",
      OFF_FLAG,
    ]);
  });
});

describe("turnOff leaves the deleting to the caller", () => {
  it.each([
    ["without a spec", [tool()], 7, undefined],
    ["for an ordinary widget", [tool()], 7, ordinary],
    ["for an unknown id", [tool()], 99, spec],
    ["for an extra copy", [tool(7), tool(8)], 8, spec],
  ])("%s", (_, widgets, wmId, itsSpec) => {
    const before = structuredClone(widgets);
    expect(turnOff(widgets, wmId, itsSpec)).toBe(false);
    expect(widgets).toEqual(before);
  });
});

describe("turnOn", () => {
  it.each([
    ["an ordinary widget", [tool()], ordinary],
    ["a widget without a spec", [tool()], undefined],
    ["a widget never added", [other], spec],
  ])("lets the caller create %s", (_, widgets, itsSpec) => {
    expect(turnOn(widgets, "tool", itsSpec)).toBeNull();
  });

  it("returns a widget that is on, unchanged", () => {
    const widget = tool();
    expect(turnOn([widget], "tool", spec)).toEqual({ widget, wasOff: false });
    expect(widget).toEqual(tool());
  });

  it("picks the oldest of two copies, the one keepOneCopy keeps", () => {
    const older = tool(3);
    expect(turnOn([tool(8), older], "tool", spec)!.widget).toBe(older);
  });
});
