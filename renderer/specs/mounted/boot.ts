// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Mounts the real overlay (OverlayWindow, SettingsWindow, WidgetExpedition, Config.ts) with a
// faked connection to main, so a test can press Save or Delete and see what main would be told.
// Import it before anything from "@/": the mocks below must be in place first.
import { vi } from "vitest";
import {
  createApp,
  nextTick,
  type ComponentInternalInstance,
  type VNode,
} from "vue";
import { createI18n } from "vue-i18n";
import type { Config } from "@/web/Config";
import type { ExpeditionWidget, WidgetManager } from "@/web/overlay/interfaces";

interface Sent {
  name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: any;
}

const host = vi.hoisted(() => ({
  sent: [] as Sent[],
  bus: new EventTarget(),
  stored: "",
  prices: [] as Array<{ name: string; primaryValue: number }>,
}));

vi.mock("@/web/background/IPC", () => ({
  Host: {
    isElectron: true,
    logs: { value: "" },
    sendEvent: (e: Sent) => host.sent.push(e),
    onEvent: (name: string, cb: (payload: unknown) => void) => {
      const controller = new AbortController();
      host.bus.addEventListener(name, (e) => cb((e as CustomEvent).detail), {
        signal: controller.signal,
      });
      return controller;
    },
    getConfig: async () => host.stored,
  },
}));
vi.mock("@/web/background/Prices", () => ({
  displayRounding: (x: number) => x,
  usePoeninja: () => ({
    getFlatPriceEntries: () => host.prices,
    queuePricesFetch() {},
    autoCurrency: (min: number) => ({ min, max: min, currency: "div" }),
  }),
}));
vi.mock("@/web/background/Leagues", () => ({
  useLeagues: () => ({ load() {} }),
}));
vi.mock("@/web/client-log/client-log", () => ({
  useClientLog: () => ({ handleLine() {} }),
}));
vi.mock("@/assets/data", () => ({ APP_PATRONS: [] }));

// Only the overlay, the settings window and Expedition are real; every other widget and
// settings page pulls in the item database.
const emptyPage = vi.hoisted(() => () => ({
  default: { name: "stub", render: () => null },
}));
vi.mock("@/web/settings/hotkeys.vue", emptyPage);
vi.mock("@/web/settings/chat.vue", emptyPage);
vi.mock("@/web/settings/general.vue", emptyPage);
vi.mock("@/web/settings/about.vue", emptyPage);
vi.mock("@/web/settings/help.vue", emptyPage);
vi.mock("@/web/settings/debug.vue", emptyPage);
vi.mock("@/web/price-check/settings-price-check.vue", emptyPage);
vi.mock("@/web/item-check/settings-item-check.vue", emptyPage);
vi.mock("@/web/map-check/settings-maps.vue", emptyPage);
vi.mock("@/web/stash-search/stash-search-editor.vue", emptyPage);
vi.mock("@/web/stopwatch/settings-stopwatch.vue", emptyPage);
vi.mock("@/web/item-search/settings-item-search.vue", emptyPage);
vi.mock("@/web/leveling/settings-leveling.vue", emptyPage);
vi.mock("@/web/library/settings-library.vue", emptyPage);
vi.mock("@/web/expedition-check/settings-expedition.vue", emptyPage);
vi.mock("@/web/quest-tracker/settings-quest-tracker.vue", emptyPage);
vi.mock("@/web/overlay/DevWidget.vue", emptyPage);

const mounted = vi.hoisted(() => ({
  components: {} as Record<string, unknown>,
}));
vi.mock("@/web/overlay/widget-registry", () => ({
  registry: {
    widgets: [],
    getWidgetComponent: (type: string) =>
      mounted.components[type] ?? { render: () => null },
  },
}));

export const EXPEDITION_ID = 7;
export const SETTINGS_ID = 2;

const widget = (wmId: number, wmType: string, more = {}) => ({
  wmId,
  wmType,
  wmTitle: "",
  wmWants: "hide",
  wmZorder: null,
  wmFlags: [] as string[],
  ...more,
});

/** A saved config with an Expedition widget nobody's defaults look like. */
export function defaultStored(expedition: object = {}) {
  return {
    configVersion: 37,
    commands: [],
    fontSize: 16,
    alphas: [],
    overlayKey: "x",
    widgets: [
      widget(1, "menu", { wmZorder: 1, wmWants: "show" }),
      widget(SETTINGS_ID, "settings", {
        wmZorder: "exclusive",
        wmFlags: ["invisible-on-blur", "ignore-ui-visibility"],
      }),
      widget(3, "price-check"),
      widget(4, "item-check"),
      widget(5, "library"),
      widget(6, "delve-grid"),
      widget(EXPEDITION_ID, "expedition-check", {
        wmWants: "show",
        anchor: { pos: "tl", x: 40, y: 10 },
        mode: "hotkey",
        hotkey: "F7",
        region: { x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
        pollIntervalMs: 5000,
        showRawOcr: false,
        colorCodeValues: false,
        rewardNames: "shown",
        trackRunes: false,
        runeDisplay: "all",
        continuousScan: false,
        ...expedition,
      }),
    ],
  };
}

export const sent = host.sent;
export const saves = () =>
  sent.filter((e) => e.name === "CLIENT->MAIN::save-config");
export const lastSaved = (): Config =>
  JSON.parse(saves().at(-1)!.payload.contents);
export const scanRequests = () =>
  sent.filter((e) => e.name.endsWith("::request-ocr")).length;

/** The hotkeys main was last told to register. */
export function shortcuts(): string[] {
  const last = sent
    .filter((e) => e.name === "CLIENT->MAIN::update-host-config")
    .at(-1);
  if (!last) throw new Error("main was never sent a host config");
  return last.payload.shortcuts.map((s: { shortcut: string }) => s.shortcut);
}

export async function flush() {
  for (let i = 0; i < 10; i++) await nextTick();
}

export function emit(name: string, detail: unknown) {
  host.bus.dispatchEvent(new CustomEvent(name, { detail }));
}

/** What main does after every save: send the saved text back to every window. */
export function echoLastSave() {
  emit("MAIN->CLIENT::config-changed", {
    contents: saves().at(-1)!.payload.contents,
  });
}

/** One finished scan of a reward panel. */
export function scanReply(texts = ["3x Exalted Orb"]) {
  emit("MAIN->CLIENT::ocr-text", {
    target: "expedition-price",
    pressTime: 1,
    ocrTime: 1,
    paragraphs: [],
    rows: texts.map((text, i) => ({ text, y: 0.1 + i * 0.1, height: 0.05 })),
  });
}

/** The rune half of the same scan: which slots of the panel are in a gold frame. No strips:
 * names come from the reward text. */
export function runesReply(gildedColumns: boolean[], cellsPerRow: number[]) {
  emit("MAIN->CLIENT::expedition-runes", {
    target: "expedition-price",
    pressTime: 1,
    gildedColumns,
    rows: cellsPerRow.map((n, i) => ({
      y: 0.1 + i * 0.1,
      height: 0.05,
      cells: Array.from({ length: n }, () => ({ tier: "none" })),
    })),
  });
}

interface SettingsState {
  configClone: Config;
  save(): void;
  cancel(): void;
}

let unmountLast: (() => void) | null = null;

/** Call in afterEach: an app left behind by one failing test broke every test after it. */
export function unmountApp() {
  unmountLast?.();
  unmountLast = null;
}

export async function boot(
  opts: {
    expedition?: object;
    stored?: string;
    /** what the app gets for a file under public/, by file name; anything else fails */
    files?: Record<string, unknown>;
    prices?: Array<{ name: string; primaryValue: number }>;
    /** real texts for a test that needs them; any other text shows as its key */
    messages?: Record<string, Record<string, string>>;
  } = {},
) {
  unmountApp();
  sent.length = 0;
  host.bus = new EventTarget();
  host.stored = opts.stored ?? JSON.stringify(defaultStored(opts.expedition));
  host.prices = opts.prices ?? [];
  // The app fetches each data file once and keeps it, so other files need fresh modules.
  if (opts.files) vi.resetModules();
  const files = opts.files ?? {};
  globalThis.fetch = vi.fn(async (url: string) => {
    const name = url.split("/").at(-1)!;
    return { ok: name in files, json: async () => files[name] ?? {} };
  }) as unknown as typeof fetch;

  const C = await import("@/web/Config");
  await C.initConfig();
  mounted.components = {
    "settings": (await import("@/web/settings/SettingsWindow.vue")).default,
    "expedition-check": (
      await import("@/web/expedition-check/WidgetExpedition.vue")
    ).default,
  };
  const Overlay = (await import("@/web/overlay/OverlayWindow.vue")).default;

  // The overlay lives as long as the app does, so it never takes these off again.
  const listeners = new AbortController();
  const targets = [window, document].map((target) => {
    const add = target.addEventListener;
    target.addEventListener = ((name: string, cb: EventListener) =>
      add.call(target, name, cb, { signal: listeners.signal })) as typeof add;
    return () => {
      target.addEventListener = add;
    };
  });

  const app = createApp(Overlay);
  app.use(
    createI18n({
      legacy: false,
      locale: "en",
      messages: { en: opts.messages ?? {} },
      missingWarn: false,
      fallbackWarn: false,
    }),
  );
  const el = document.createElement("div");
  document.body.replaceChildren(el);
  const root = app.mount(el);
  unmountLast = () => {
    app.unmount();
    listeners.abort();
    targets.forEach((restore) => restore());
    document.body.replaceChildren();
  };
  await flush();

  const instance = root.$ as ComponentInternalInstance & {
    provides: Record<string, unknown>;
  };
  return {
    wm: instance.provides.wm as WidgetManager,
    config: () => C.AppConfig(),
    expedition: () =>
      C.AppConfig().widgets.find((w) => w.wmType === "expedition-check") as
        ExpeditionWidget | undefined,
    settings: () => findSettings(instance.subTree),
  };
}

function findSettings(vnode: VNode | null): SettingsState {
  const search = (v: VNode | null): SettingsState | undefined => {
    const state = v?.component as
      { setupState?: Partial<SettingsState> } | null | undefined;
    if (state?.setupState?.save && state.setupState.cancel) {
      return state.setupState as SettingsState;
    }
    if (v?.component) return search(v.component.subTree);
    if (!Array.isArray(v?.children)) return undefined;
    for (const child of v!.children) {
      const found = search(child as VNode);
      if (found) return found;
    }
  };
  const found = search(vnode);
  if (!found) throw new Error("the settings window is not mounted");
  return found;
}
