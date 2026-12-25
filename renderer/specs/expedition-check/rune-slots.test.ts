import { describe, it, expect } from "vitest";
import { slotsForStrip, TONNA_GOLD_BINS } from "@/web/expedition-check/rune-slots";

// Synthetic gold profiles: TONNA_GOLD_BINS columns, 0 = no gold, 1 = all gold. A cage is
// two narrow vertical bars, so a gilded slot gets a bar of height v at its first
// and last bin.
function profile(count: number, gold: Record<number, number>): number[] {
  const out = new Array<number>(TONNA_GOLD_BINS).fill(0);
  const per = TONNA_GOLD_BINS / count;
  for (const [slot, v] of Object.entries(gold)) {
    out[Math.round(+slot * per)] = v;
    out[Math.round((+slot + 1) * per) - 1] = v;
  }
  return out;
}
// width 0.5 of the region, height 0.1, square region: pitch/RH = 0.5/(N*0.1)
const strip = (goldProfile: number[], width = 0.5) => ({ x: 0.1, width, height: 0.1, goldProfile });

describe("slotsForStrip", () => {
  it("N equal slots, two gold peaks -> slots 1 and 5 gilded", () => {
    const r = slotsForStrip(strip(profile(6, { 1: 0.9, 5: 0.85 })), 6, 1)!;
    expect(r.map((s) => s.gilded)).toEqual([false, true, false, false, false, true]);
  });
  it("a weak peak in the ambiguous band -> null for that slot", () => {
    const r = slotsForStrip(strip(profile(6, { 1: 0.9, 4: 0.06 })), 6, 1)!;
    expect(r.map((s) => s.gilded)).toEqual([false, true, false, false, null, false]);
  });
  it("a plain slot between two gilded ones stays plain", () => {
    const r = slotsForStrip(strip(profile(6, { 1: 0.9, 3: 0.9 })), 6, 1)!;
    expect(r.map((s) => s.gilded)).toEqual([false, true, false, true, false, false]);
  });
  it("cage bars a few bins off the equal cut still count", () => {
    // slot 2 of 5 is bins 38-58 (19.2 per slot): bars at 41 and 60, as measured in
    // the own fixture full_uncropped_5rows
    const p = new Array<number>(96).fill(0);
    p[41] = 0.6;
    p[60] = 0.5;
    const r = slotsForStrip(strip(p, 0.5), 5, 1)!;
    expect(r[2].gilded).toBe(true);
  });
  it("a strip one cell short gives null gilding, not shifted slots", () => {
    // N=6, 5 cells detected 0.08 apart: the strip is 5 pitches wide, not 6
    const p = profile(6, { 1: 0.9 });
    expect(slotsForStrip(strip(p, 0.42), 6, 1, 0.08)).toBeNull();
    // a strip that does span 6 pitches still cuts
    expect(slotsForStrip(strip(p, 0.5), 6, 1, 0.08)).not.toBeNull();
  });
  it("N=2 with the strip of one cell gives null", () => {
    expect(slotsForStrip(strip(profile(2, { 0: 0.9 }), 0.1), 2, 1, 0.1)).toBeNull();
  });
  it("pitch out of range -> null", () => {
    // 0.5 / (2 * 0.1) = 2.5x the band height: too wide for 2 slots
    expect(slotsForStrip(strip(profile(2, { 0: 0.9 })), 2, 1)).toBeNull();
    // 0.5 / (12 * 0.1) = 0.42x: too narrow for 12 slots
    expect(slotsForStrip(strip(profile(12, { 0: 0.9 })), 12, 1)).toBeNull();
  });
  it("uses the region aspect for the pitch", () => {
    // 6 slots, aspect 2 -> 1.67x: out of range; aspect 1 is fine
    expect(slotsForStrip(strip(profile(6, {})), 6, 2)).toBeNull();
    expect(slotsForStrip(strip(profile(6, {})), 6, 1)).not.toBeNull();
  });
  it("rejects a profile of the wrong length and a zero count", () => {
    expect(slotsForStrip(strip([0, 1]), 6, 1)).toBeNull();
    expect(slotsForStrip(strip(profile(6, {})), 0, 1)).toBeNull();
  });
});
