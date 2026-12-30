// Removing and adding the Expedition widget in the real overlay: the "add once" kind
// (src/web/overlay/add-once.ts).
import {
  EXPEDITION_ID,
  SETTINGS_ID,
  boot,
  defaultStored,
  echoLastSave,
  flush,
  lastSaved,
  saves,
  scanReply,
  scanRequests,
  sent,
  shortcuts,
  unmountApp,
} from "./boot";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Widget } from "@/web/overlay/widgets";

type App = Awaited<ReturnType<typeof boot>>;

const onScreen = () =>
  document.querySelector(`#widget-${EXPEDITION_ID}`) !== null;
const copies = (app: App) =>
  app.config().widgets.filter((w) => w.wmType === "expedition-check");
const settingsShown = (app: App) =>
  app.config().widgets.find((w) => w.wmId === SETTINGS_ID)!.wmWants === "show";

/** Everything but where the window manager keeps its own notes. */
function settingsOf(widget: Widget | undefined) {
  const own = ["wmWants", "wmZorder", "wmFlags"];
  const entries = Object.entries(widget!).filter(([key]) => !own.includes(key));
  return JSON.parse(JSON.stringify(Object.fromEntries(entries)));
}

/** Holds the widget's own Delete button, as a user does. */
async function holdDelete() {
  const wasFake = vi.isFakeTimers();
  if (!wasFake) vi.useFakeTimers();
  const buttons = document.querySelectorAll(`#widget-${EXPEDITION_ID} button`);
  buttons[buttons.length - 1].dispatchEvent(new Event("mousedown"));
  await vi.advanceTimersByTimeAsync(1100);
  if (!wasFake) vi.useRealTimers();
}

async function add(app: App) {
  app.wm.create("expedition-check");
  await flush();
}

afterEach(() => {
  vi.useRealTimers();
  unmountApp();
});

describe("removing the Expedition widget and adding it again", () => {
  it("survives a restart with every setting, and does nothing while off", async () => {
    let app = await boot({
      expedition: { continuousScan: true, fromANewerVersion: { a: 1 } },
    });
    expect(shortcuts()).toContain("F7");
    const before = settingsOf(app.expedition());
    sent.length = 0;

    await holdDelete();
    await flush();
    expect(onScreen()).toBe(false);
    expect(shortcuts()).not.toContain("F7");
    expect(saves()).toHaveLength(1);

    app = await boot({ stored: JSON.stringify(lastSaved()) });
    expect(onScreen()).toBe(false);
    expect(shortcuts()).not.toContain("F7");
    expect(scanRequests()).toBe(0);
    sent.length = 0;

    await add(app);
    expect(copies(app)).toHaveLength(1);
    expect(settingsOf(app.expedition())).toEqual(before);
    expect(onScreen()).toBe(true);
    expect(app.expedition()!.wmWants).toBe("show");
    expect(shortcuts()).toContain("F7");
    expect(scanRequests()).toBeGreaterThan(0); // continuous scanning is back
    expect(saves()).toHaveLength(1);
    expect(settingsShown(app)).toBe(false);
  });

  it("scans no more, not even when a last reply arrives", async () => {
    // Fake before the app starts: a timer made with the real clock would never fire here,
    // and one left running would go unnoticed.
    vi.useFakeTimers();
    await boot({ expedition: { continuousScan: true } });
    sent.length = 0;
    await vi.advanceTimersByTimeAsync(20_000);
    expect(scanRequests()).toBeGreaterThan(0);

    await holdDelete();
    await flush();
    sent.length = 0;
    await vi.advanceTimersByTimeAsync(20_000);
    expect(scanRequests()).toBe(0);
    scanReply();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(scanRequests()).toBe(0);
  });

  it("a cleared hotkey stays cleared", async () => {
    const app = await boot({ expedition: { hotkey: null } });
    await holdDelete();
    await flush();
    await add(app);
    expect(app.expedition()!.hotkey).toBeNull();
  });

  it("a settings broadcast while off changes nothing", async () => {
    const app = await boot();
    const before = settingsOf(app.expedition());
    await holdDelete();
    await flush();
    echoLastSave();
    await flush();
    expect(onScreen()).toBe(false);
    expect(settingsOf(app.expedition())).toEqual(before);
  });

  it("adding it back at once leaves it on, with its hotkey", async () => {
    const app = await boot();
    sent.length = 0;
    app.wm.remove(EXPEDITION_ID);
    app.wm.create("expedition-check");
    await flush();
    expect(copies(app)).toHaveLength(1);
    expect(onScreen()).toBe(true);
    expect(shortcuts()).toContain("F7");
  });
});

describe("adding the Expedition widget", () => {
  it("while it is on opens its settings, without a second copy", async () => {
    const app = await boot();
    const before = settingsOf(app.expedition());
    await add(app);
    expect(copies(app)).toHaveLength(1);
    expect(settingsOf(app.expedition())).toEqual(before);
    expect(settingsShown(app)).toBe(true);
  });

  it("for the first time gives it defaults and opens its settings", async () => {
    const stored = defaultStored();
    stored.widgets = stored.widgets.filter((w) => w.wmId !== EXPEDITION_ID);
    const app = await boot({ stored: JSON.stringify(stored) });
    await add(app);
    expect(app.expedition()!.hotkey).toBe("Shift + M");
    expect(settingsShown(app)).toBe(true);
  });
});

describe("what must still be deleted", () => {
  it("the extra of two copies in an older settings file; the oldest stays on", async () => {
    const stored = defaultStored();
    const [first] = stored.widgets.filter((w) => w.wmId === EXPEDITION_ID);
    stored.widgets.push({ ...first, wmId: 8, hotkey: "F9" } as typeof first);
    const app = await boot({ stored: JSON.stringify(stored) });
    expect(copies(app).map((w) => w.wmId)).toEqual([EXPEDITION_ID]);
    expect(app.expedition()!.hotkey).toBe("F7");
    expect(onScreen()).toBe(true);
  });

  it("widgets of every other kind", async () => {
    const app = await boot();
    app.wm.remove(5);
    await flush();
    expect(app.config().widgets.some((w) => w.wmId === 5)).toBe(false);
  });
});
