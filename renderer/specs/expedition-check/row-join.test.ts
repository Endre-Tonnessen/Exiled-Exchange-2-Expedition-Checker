import { describe, it, expect } from "vitest";
import { joinEligibleRows, joinRows } from "@/web/expedition-check/row-join";

const strip = (y: number, height: number, cells = 1) => ({
  y,
  height,
  cells: Array.from({ length: cells }, () => ({})),
});

describe("joinRows", () => {
  it("centre inside a band joins", () => {
    const s = [strip(0.1, 0.2)];
    // centre 0.2
    expect(joinRows([{ y: 0.18, height: 0.04 }], s)).toEqual([s[0]]);
  });

  it("centre exactly on the band edge joins", () => {
    const s = [strip(0.25, 0.25)]; // 0.25..0.5, binary-exact
    expect(joinRows([{ y: 0.125, height: 0.25 }], s)).toEqual([s[0]]); // centre 0.25
    expect(joinRows([{ y: 0.375, height: 0.25 }], s)).toEqual([s[0]]); // centre 0.5
  });

  it("a centre far from every band gets null", () => {
    // Far outside any reach of a band.
    const s = [strip(0.0, 0.25), strip(0.5, 0.25)];
    expect(joinRows([{ y: 0.9, height: 0.02 }], s)).toEqual([null]);
  });

  it("a centre between bands, a full text height from the band above, gets null", () => {
    // Gap 1.0 text heights: beyond the cap, so the band above is not this row's.
    const s = [strip(0.0, 0.25), strip(0.5, 0.25)];
    expect(joinRows([{ y: 0.35, height: 0.1 }], s)).toEqual([null]); // centre 0.4
  });

  it("a zero-cell band is never joined", () => {
    const s = [strip(0.0, 0.5, 0)];
    expect(joinRows([{ y: 0.2, height: 0.1 }], s)).toEqual([null]);
  });

  it("two text rows never claim the same strip", () => {
    // Binary-exact fractions so the tie is a true tie, not float noise.
    const s = [strip(0, 1)]; // centre 0.5
    // centres 0.25 and 0.75 are equally far: the earlier text row wins
    const tie = joinRows(
      [
        { y: 0.1875, height: 0.125 },
        { y: 0.6875, height: 0.125 },
      ],
      s,
    );
    expect(tie).toEqual([s[0], null]);
    // centres 0.25 and 0.5: the nearer one wins even though it is later
    const near = joinRows(
      [
        { y: 0.1875, height: 0.125 },
        { y: 0.4375, height: 0.125 },
      ],
      s,
    );
    expect(near).toEqual([null, s[0]]);
  });

  it("the loser of a contested strip gets null, not a second-choice strip", () => {
    // Overlapping strips. Both centres are inside strip A, so they contest it;
    // row 1's centre (0.375) is ALSO inside the unclaimed strip B, yet it must
    // not fall back to B: each row only considers its first containing strip.
    const s = [strip(0, 0.5), strip(0.25, 0.5)]; // A 0..0.5, B 0.25..0.75
    const r = joinRows(
      [
        { y: 0.1875, height: 0.125 }, // centre 0.25 = A's centre, wins A
        { y: 0.3125, height: 0.125 }, // centre 0.375, in A and B
      ],
      s,
    );
    expect(r).toEqual([s[0], null]);
  });

  it("the first of several containing strips wins", () => {
    const s = [strip(0, 0.5), strip(0.25, 0.5)]; // both contain 0.375
    expect(joinRows([{ y: 0.3125, height: 0.125 }], s)).toEqual([s[0]]);
  });
});

describe("joinEligibleRows", () => {
  it("an unparsed line must not steal a strip", () => {
    const s = [strip(0, 1)]; // centre 0.5
    const text = [
      { y: 0.1875, height: 0.125 }, // parsed, centre 0.25
      { y: 0.4375, height: 0.125 }, // unparsed, centre 0.5: nearer
    ];
    expect(joinRows(text, s)).toEqual([null, s[0]]); // the old failure mode
    expect(joinEligibleRows(text, s, [true, false])).toEqual([s[0], null]);
  });
});

describe("joinRows edge cases", () => {
  it("returns one entry per text row, empty input included", () => {
    expect(joinRows([], [strip(0, 1)])).toEqual([]);
    expect(joinRows([{ y: 0, height: 0.1 }], [])).toEqual([null]);
  });
});

// Binary-exact fractions throughout. Text: height 0.125, so the cap (0.25 text
// heights) is 0.03125. See MAX_GAP_ABOVE in row-join.ts for the measurements.
describe("joinRows nearest band above (capped)", () => {
  const text = { y: 0.5, height: 0.125 }; // centre 0.5625

  it("claims a band above whose bottom is within the cap", () => {
    const s = [strip(0.25, 0.21875)]; // bottom 0.46875: gap exactly 0.25 heights
    expect(joinRows([text], s)).toEqual([s[0]]);
  });

  it("does not claim a band above beyond the cap", () => {
    const s = [strip(0.125, 0.25)]; // bottom 0.375: gap 1.0 heights
    expect(joinRows([text], s)).toEqual([null]);
  });

  it("does not claim a band below the text, even touching it", () => {
    expect(joinRows([text], [strip(0.625, 0.125)])).toEqual([null]);
  });

  it("the band containing the centre beats a nearer-capped band above", () => {
    const s = [strip(0.25, 0.21875), strip(0.5, 0.25)]; // second contains 0.5625
    expect(joinRows([text], s)).toEqual([s[1]]);
  });

  it("of several bands within the cap, the nearest above wins", () => {
    const s = [strip(0.125, 0.34375), strip(0.25, 0.21875)]; // both end at 0.46875
    expect(joinRows([text], s)).toEqual([s[1]]); // centre 0.359 beats 0.297
  });

  it("at-most-once still applies to a band claimed from above", () => {
    const s = [strip(0.25, 0.21875)]; // centre 0.359
    const r = joinRows(
      [
        { y: 0.5, height: 0.125 }, // centre 0.5625, claims from above
        { y: 0.4375, height: 0.0625 }, // centre 0.46875, inside the band, nearer
      ],
      s,
    );
    expect(r).toEqual([null, s[0]]);
  });

  it("a row does not claim the previous row's band when that row's text is missing", () => {
    // Band 0.25..0.5 belongs to a row whose text OCR dropped (or parseLine
    // rejected). The next row sits a full text height below it: not its band.
    const s = [strip(0.25, 0.25)];
    const next = { y: 0.625, height: 0.125 };
    expect(joinRows([next], s)).toEqual([null]);
    const dropped = { y: 0.3125, height: 0.125 }; // would contain the band's centre
    expect(joinEligibleRows([dropped, next], s, [false, true])).toEqual([null, null]);
    expect(joinEligibleRows([dropped, next], s, [true, true])).toEqual([s[0], null]);
  });
});
