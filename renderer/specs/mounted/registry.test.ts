// Every widget the app really has: a new tool with `addOnce: true` is checked here for being
// declared right. That it stops its own work when removed needs a test of its own, like
// add-once.test.ts. Kept apart from boot.ts, which replaces the registry.
import { afterEach, describe, expect, it, vi } from "vitest";
import { isOff, turnOff, turnOn } from "@/web/overlay/add-once";
import type { Widget, WidgetSpec } from "@/web/overlay/widgets";

vi.mock("@/web/background/IPC", () => ({
  Host: {
    isElectron: true,
    logs: { value: "" },
    sendEvent() {},
    onEvent: () => new AbortController(),
  },
}));
vi.mock("@/assets/data", async (original) => ({
  ...(await original<object>()),
  APP_PATRONS: [],
}));

// The registry and the overlay import each other; the app enters through the overlay.
await import("@/web/overlay/OverlayWindow.vue");
const { registry } = await import("@/web/overlay/widget-registry");
const addOnce = registry.widgets
  .map((w) => w.widget as WidgetSpec)
  .filter((s) => s.addOnce);

afterEach(() => vi.restoreAllMocks());

describe("add-once widgets in the app", () => {
  it("include Expedition", () => {
    expect(addOnce.map((s) => s.type)).toContain("expedition-check");
  });

  it.each(addOnce.map((s) => [s.type, s] as const))(
    "%s can be added, removed and added again",
    (type, spec) => {
      expect(spec.instances).toBe("multi"); // or it isn't listed under "+"
      const widget = {
        wmId: 1,
        wmType: type,
        wmWants: "show",
        wmFlags: [] as string[],
      } as unknown as Widget;
      expect(turnOff([widget], 1, spec)).toBe(true);
      expect(isOff(widget)).toBe(true);
      expect(turnOn([widget], type, spec)).toEqual({ widget, wasOff: true });
    },
  );
});
