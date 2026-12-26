import { describe, it, expect } from "vitest";
import { guidePosition } from "@/web/expedition-check/region";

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
