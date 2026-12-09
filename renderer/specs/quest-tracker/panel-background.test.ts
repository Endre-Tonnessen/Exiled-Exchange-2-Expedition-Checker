// Tests for when the quest tracker panel is see-through.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect } from "vitest";
import { panelBackground } from "@/web/quest-tracker/widget";

describe("panelBackground", () => {
  it("is opaque while the overlay is open, whatever alwaysShow says", () => {
    expect(panelBackground(true, true)).toBeNull();
    expect(panelBackground(true, false)).toBeNull();
  });
  it("is see-through only when always shown with the overlay closed", () => {
    expect(panelBackground(false, true)).toMatch(/^rgba\(.*0\.\d+\)$/);
  });
  it("stays opaque when hidden-by-default mode is on and the overlay is closed", () => {
    expect(panelBackground(false, false)).toBeNull();
  });
});
