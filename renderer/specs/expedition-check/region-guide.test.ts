import { describe, it, expect } from "vitest";
import { defaultRegion, guidePosition } from "@/web/expedition-check/region";

describe("guidePosition", () => {
  it("sits right of the box, level with its top", () => {
    expect(guidePosition({ x: 0.01, y: 0.1, width: 0.25, height: 0.5 })).toEqual({
      left: "calc(26% + 1.5rem)",
      top: "10%",
    });
  });

  it("moves to the left when the box is on the right side of the screen", () => {
    expect(guidePosition({ x: 0.6, y: 0.1, width: 0.25, height: 0.5 })).toEqual({
      right: "calc(40% + 1.5rem)",
      top: "10%",
    });
  });

  it("does not follow a low box off the bottom of the screen", () => {
    expect(guidePosition({ x: 0.01, y: 0.8, width: 0.25, height: 0.1 }).top).toBe("40%");
  });
});

describe("defaultRegion", () => {
  // The reward rows on a full 3840x2160 screenshot, as shares of the window's HEIGHT: the
  // panel scales with the height. Measured on 16:9 only; the other shapes assume the same.
  const ROWS = { left: 0.047, right: 0.503 };

  it.each([
    ["1920x1080", 1920, 1080],
    ["2560x1440", 2560, 1440],
    ["3840x2160", 3840, 2160],
    ["1920x1200", 1920, 1200],
    ["3440x1440", 3440, 1440],
  ])("frames the reward rows tightly at %s", (_name, width, height) => {
    const box = defaultRegion({ width, height });
    const left = (box.x * width) / height;
    const right = ((box.x + box.width) * width) / height;
    expect(ROWS.left - left).toBeGreaterThan(0);
    expect(ROWS.left - left).toBeLessThan(0.01);
    expect(right - ROWS.right).toBeGreaterThan(0);
    expect(right - ROWS.right).toBeLessThan(0.01);
  });

  it("keeps the box inside a window of any size", () => {
    const box = defaultRegion({ width: 800, height: 600 });
    expect(box.x + box.width).toBeLessThan(1);
    expect(box.y + box.height).toBeLessThan(1);
  });
});
