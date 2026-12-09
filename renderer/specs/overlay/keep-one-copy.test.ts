// Tests for the one-copy rule shared by widgets that must exist at most once.
// Read notes/quest-tracker/SOURCES.md before updating.
import { describe, expect, it, vi } from "vitest";
import { isDuplicate, keepOneCopy } from "@/web/overlay/keep-one-copy";
import type { Widget } from "@/web/overlay/widgets";

const w = (wmId: number, wmType: string) => ({ wmId, wmType }) as Widget;

describe("isDuplicate", () => {
  it("is false for the only copy", () => {
    const a = w(2, "quest-tracker");
    expect(isDuplicate([w(1, "timer"), a], a)).toBe(false);
  });

  it("is false for the lowest wmId and true for a higher one", () => {
    const a = w(2, "quest-tracker");
    const b = w(5, "quest-tracker");
    expect(isDuplicate([a, b], a)).toBe(false);
    expect(isDuplicate([a, b], b)).toBe(true);
  });

  it("an existing config with two expedition widgets keeps the lower wmId", () => {
    const older = w(3, "expedition-check");
    const newer = w(9, "expedition-check");
    const list = [w(1, "quest-tracker"), older, w(5, "timer"), newer];
    expect(isDuplicate(list, older)).toBe(false);
    expect(isDuplicate(list, newer)).toBe(true);
  });

  it("ignores widgets of other types", () => {
    const a = w(5, "quest-tracker");
    expect(isDuplicate([w(1, "timer"), a], a)).toBe(false);
  });
});

describe("keepOneCopy", () => {
  it("returns true and removes nothing for the first copy", async () => {
    const a = w(1, "quest-tracker");
    const wm = { widgets: { value: [a] }, remove: vi.fn() };
    expect(keepOneCopy(a, wm as never)).toBe(true);
    await Promise.resolve();
    expect(wm.remove).not.toHaveBeenCalled();
  });

  it("returns false and removes the duplicate on the next tick", async () => {
    const a = w(1, "quest-tracker");
    const b = w(2, "quest-tracker");
    const wm = { widgets: { value: [a, b] }, remove: vi.fn() };
    expect(keepOneCopy(b, wm as never)).toBe(false);
    expect(wm.remove).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(wm.remove).toHaveBeenCalledWith(2);
  });
});
