import { describe, it, expect } from "vitest";
import { createSettingsHider } from "@/web/expedition-check/settings-hider";

const el = (visibility = "") => ({ style: { visibility } });

describe("createSettingsHider", () => {
  it("hides, then restores the previous visibility", () => {
    const e = el("");
    const h = createSettingsHider(() => e);
    h.hide();
    expect(e.style.visibility).toBe("hidden");
    h.restore();
    expect(e.style.visibility).toBe("");
  });

  it("restores a non-empty previous value, not a blanket empty string", () => {
    const e = el("visible");
    const h = createSettingsHider(() => e);
    h.hide();
    h.restore();
    expect(e.style.visibility).toBe("visible");
  });

  it("a second hide does not overwrite the remembered value with 'hidden'", () => {
    const e = el("");
    const h = createSettingsHider(() => e);
    h.hide();
    h.hide();
    h.restore();
    expect(e.style.visibility).toBe("");
  });

  it("restore without hide, and a missing element, are harmless", () => {
    const e = el("");
    createSettingsHider(() => e).restore();
    expect(e.style.visibility).toBe("");
    const h = createSettingsHider(() => null);
    h.hide();
    h.restore();
  });

  it("restores the element it hid even if the lookup now finds nothing", () => {
    let current: ReturnType<typeof el> | null = el("");
    const first = current;
    const h = createSettingsHider(() => current);
    h.hide();
    current = null; // settings widget gone from the list
    h.restore();
    expect(first.style.visibility).toBe("");
  });
});
