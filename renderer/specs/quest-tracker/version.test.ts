import { describe, it, expect } from "vitest";
import { compareVersions } from "../../src/web/quest-tracker/data/version";

describe("compareVersions", () => {
  it("1.0 is newer than every early-access 4.x tag", () => {
    expect(compareVersions("1.0.0", "4.5.3")).toBe(1);
    expect(compareVersions("4.5.5d", "1.0.0")).toBe(-1);
  });
  it("within an era, the old order holds", () => {
    expect(compareVersions("1.0.1", "1.0.0")).toBe(1);
    expect(compareVersions("4.5.5d", "4.5.5c")).toBe(1);
    expect(compareVersions("4.10.0", "4.9.9")).toBe(1);
    expect(compareVersions("4.5.5", "4.5.3")).toBe(1);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
  });
});
