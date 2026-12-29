import { describe, expect, it, vi } from "vitest";
import { settingsToOpenOnAdd } from "@/web/expedition-check/open-on-add";
import { openWidgetSettings } from "@/web/overlay/open-widget-settings";
import type { Widget } from "@/web/overlay/widgets";

const w = (wmId: number, wmType: string, fresh = false) =>
  ({ wmId, wmType, wmFlags: fresh ? ["uninitialized"] : [] }) as unknown as Widget;

describe("settingsToOpenOnAdd", () => {
  it("a freshly added only copy opens its own settings", () => {
    const self = w(7, "expedition-check", true);
    expect(settingsToOpenOnAdd([w(1, "timer"), self], self)).toBe(7);
  });

  it("a freshly added second copy opens the older copy's settings, not its own", () => {
    const older = w(3, "expedition-check");
    const self = w(7, "expedition-check", true);
    expect(settingsToOpenOnAdd([older, w(5, "timer"), self], self)).toBe(3);
  });

  it("an existing widget at app start opens nothing", () => {
    const self = w(7, "expedition-check");
    expect(settingsToOpenOnAdd([self], self)).toBeNull();
  });

  it("a duplicate found in a saved config at app start opens nothing", () => {
    const older = w(3, "expedition-check");
    const self = w(7, "expedition-check");
    expect(settingsToOpenOnAdd([older, self], self)).toBeNull();
  });
});

describe("openWidgetSettings", () => {
  it("points the settings window at the widget, then shows it", () => {
    const calls: string[] = [];
    const wm = {
      widgets: { value: [w(2, "settings"), w(7, "expedition-check")] },
      setFlag: vi.fn((id: number, flag: string, on: boolean) => calls.push(`flag ${id} ${flag} ${on}`)),
      show: vi.fn((id: number) => calls.push(`show ${id}`)),
    };
    openWidgetSettings(wm as never, 7);
    expect(calls).toEqual(["flag 2 settings::widget=7 true", "show 2"]);
  });

  it("leaves an already open settings window alone", () => {
    const settings = { ...w(2, "settings"), wmWants: "show" };
    const wm = { widgets: { value: [settings] }, setFlag: vi.fn(), show: vi.fn() };
    openWidgetSettings(wm as never, 7);
    expect(wm.setFlag).not.toHaveBeenCalled();
    expect(wm.show).not.toHaveBeenCalled();
  });
});
