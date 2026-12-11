import { describe, it, expect } from "vitest";
import { nextTick, reactive, watch } from "vue";
import { followRegion, regionKey } from "@/web/expedition-check/region-follow";

type Region = { x: number; y: number; width: number; height: number };
interface Cfg {
  region?: Region;
  anchor: { x: number; y: number };
}

const R: Region = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };

function setup() {
  // Mirrors the widget: `holder.config` is what props.config is, replaced
  // wholesale by Config.ts updateConfig() on every config-changed broadcast.
  const holder = reactive<{ config: Cfg }>({
    config: { region: { ...R }, anchor: { x: 1, y: 1 } },
  });
  followRegion(
    () => holder.config.region,
    (r) => {
      holder.config.anchor = { x: r.x + r.width, y: r.y };
    },
  );
  return holder;
}

describe("followRegion", () => {
  it("keeps a dragged anchor when the config is replaced by an equal copy", async () => {
    const h = setup();
    h.config.anchor = { x: 55, y: 66 }; // the user dragged the widget
    h.config = JSON.parse(JSON.stringify(h.config)); // config-changed broadcast
    await nextTick();
    expect(h.config.anchor).toEqual({ x: 55, y: 66 });
  });

  it("moves the anchor when the region values really change", async () => {
    const h = setup();
    h.config.anchor = { x: 55, y: 66 };
    h.config.region = { ...R, x: 0.5 };
    await nextTick();
    expect(h.config.anchor).toEqual({ x: 0.8, y: 0.2 });
  });

  it("moves the anchor when a copied config carries a changed region", async () => {
    const h = setup();
    const copy = JSON.parse(JSON.stringify(h.config));
    copy.region.height = 0.9;
    h.config = copy;
    await nextTick();
    expect(h.config.anchor).toEqual({ x: 0.4, y: 0.2 });
  });
});

describe("regionKey", () => {
  it("is equal for equal values and differs on any field", () => {
    expect(regionKey({ ...R })).toBe(regionKey({ ...R }));
    for (const k of ["x", "y", "width", "height"] as const) {
      expect(regionKey({ ...R, [k]: 0.99 })).not.toBe(regionKey(R));
    }
    expect(regionKey(undefined)).toBe(null);
  });

  it("makes a plain watch fire only on value changes", async () => {
    const h = reactive<{ config: Cfg }>({ config: { region: { ...R }, anchor: { x: 0, y: 0 } } });
    let n = 0;
    watch(() => regionKey(h.config.region), () => n++);
    h.config = JSON.parse(JSON.stringify(h.config));
    await nextTick();
    expect(n).toBe(0);
    h.config.region = { ...R, y: 0.7 };
    await nextTick();
    expect(n).toBe(1);
  });
});
