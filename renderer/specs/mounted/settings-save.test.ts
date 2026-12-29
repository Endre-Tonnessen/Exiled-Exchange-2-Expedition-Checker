// Save in the real settings window. It used to write nothing until the overlay lost focus.
import {
  SETTINGS_ID,
  boot,
  echoLastSave,
  flush,
  lastSaved,
  saves,
  sent,
  shortcuts,
  unmountApp,
} from "./boot";
import { afterEach, describe, expect, it } from "vitest";
import type { Config } from "@/web/Config";
import type { ExpeditionWidget } from "@/web/overlay/interfaces";

const expeditionIn = (config: Config) =>
  config.widgets.find(
    (w) => w.wmType === "expedition-check",
  ) as ExpeditionWidget;

async function openSettings() {
  const app = await boot();
  app.wm.show(SETTINGS_ID);
  await flush();
  sent.length = 0;
  return app;
}

async function blur() {
  window.dispatchEvent(new Event("blur"));
  await flush();
}

afterEach(unmountApp);

describe("the settings window", () => {
  it("Save writes the file once, without waiting for a blur", async () => {
    const app = await openSettings();
    app.settings().configClone.fontSize = 20;
    app.settings().save();
    await flush();
    expect(saves()).toHaveLength(1);
    expect(lastSaved().fontSize).toBe(20);
    await blur();
    expect(saves()).toHaveLength(1);
  });

  it("Save tells main about a changed hotkey", async () => {
    const app = await openSettings();
    expeditionIn(app.settings().configClone).hotkey = "F9";
    app.settings().save();
    await flush();
    expect(shortcuts()).toContain("F9");
  });

  it("a changed region keeps the results box in its new place", async () => {
    const app = await openSettings();
    expeditionIn(app.settings().configClone).region!.x = 0.5;
    app.settings().save();
    await flush();
    echoLastSave();
    await flush();
    expect(app.expedition()!.anchor.x).toBeCloseTo(71);
    expect(expeditionIn(lastSaved()).anchor.x).toBeCloseTo(71);
  });

  it("Cancel writes nothing and changes nothing", async () => {
    const app = await openSettings();
    app.settings().configClone.fontSize = 20;
    app.settings().cancel();
    await flush();
    expect(saves()).toHaveLength(0);
    expect(app.config().fontSize).toBe(16);
  });

  it("a blur while settings are open writes nothing and keeps them open", async () => {
    const app = await openSettings();
    app.settings().configClone.fontSize = 20;
    await blur();
    expect(saves()).toHaveLength(0);
    expect(
      app.config().widgets.find((w) => w.wmId === SETTINGS_ID)!.wmWants,
    ).toBe("show");
  });
});
