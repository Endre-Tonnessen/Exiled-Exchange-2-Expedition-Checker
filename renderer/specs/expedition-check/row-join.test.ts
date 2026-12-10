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

  it("centre between bands gets null", () => {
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
