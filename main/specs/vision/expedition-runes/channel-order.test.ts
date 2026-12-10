// BGRA channel order (REVIEW Tier 1 #9, audit I-3). Screenshots arrive as BGRA, and
// every hue threshold assumes it. Fed RGBA, red and blue trade places and a gold
// cage border reads as blue, so "every cage missed" with no error anywhere. This
// pins the assumption on synthetic pixels with the real, vendored OpenCV: a gold
// BGRA buffer reads gold, and the same bytes in the other order do not.
//
// It runs the production colour path (toHsvMat -> hueBandColumnProfile with the
// detector's own DEFAULT_TIER_THRESHOLDS), not the whole detector: the point is
// the byte order, and a synthetic strip needs no row or cell geometry.

import { describe, it, expect, vi } from "vitest";
import { findCvBinDir } from "../../support/cv";

// Same substitution as panel-detection.test.ts: wasm-bindings assigns `cv` inside
// initCv(), so the real build is injected as a literal export of the replaced module.
vi.mock("../../../src/vision/wasm-bindings", async () => {
  const { findCvBinDir, loadRealCv } = await import("../../support/cv");
  const dir = findCvBinDir();
  const cv = dir ? await loadRealCv(dir) : null;
  return { cv, initCv: async () => {} };
});

const { cv } = await import("../../../src/vision/wasm-bindings");
const { toHsvMat, hueBandColumnProfile } = await import(
  "../../../src/vision/expedition-runes/rune-vision"
);
const { DEFAULT_TIER_THRESHOLDS } = await import(
  "../../../src/vision/expedition-runes/panel-detector"
);

const haveCv = findCvBinDir() !== null;

// A saturated gold, hue ~23 on OpenCV's 0-179 scale (goldMin 20, goldMax 32), and
// well above goldSatMin 100.
const GOLD = { r: 230, g: 190, b: 40 };

/** A solid-colour strip whose bytes are laid out in the given order. */
function strip(order: "BGRA" | "RGBA", w = 8, h = 8) {
  const mat = new (cv as any).Mat(h, w, (cv as any).CV_8UC4);
  const bytes =
    order === "BGRA"
      ? [GOLD.b, GOLD.g, GOLD.r, 255]
      : [GOLD.r, GOLD.g, GOLD.b, 255];
  for (let i = 0; i < w * h; i++) mat.data.set(bytes, i * 4);
  return mat;
}

function profileOf(order: "BGRA" | "RGBA") {
  const bgra = strip(order);
  const hsv = toHsvMat(bgra);
  try {
    return hueBandColumnProfile(hsv, DEFAULT_TIER_THRESHOLDS);
  } finally {
    bgra.delete();
    hsv.delete();
  }
}

describe.skipIf(!haveCv)("BGRA channel order", () => {
  it("a gold buffer in BGRA order reads as gold, not blue", () => {
    const p = profileOf("BGRA");
    expect(p.gold.max).toBe(1);
    expect(p.blue.max).toBe(0);
  });

  it("the same colour with its bytes in RGBA order does not read as gold", () => {
    // The failure the CHANNEL ORDER comment in rune-vision.ts warns about: red and
    // blue swap, so gold (hue ~23) becomes a blue-ish hue and lands in the blue band.
    const p = profileOf("RGBA");
    expect(p.gold.max).toBe(0);
    expect(p.blue.max).toBe(1);
  });
});
