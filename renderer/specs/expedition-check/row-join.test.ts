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
    // Was "between bands" before the search zone: a text row 0.1 tall at 0.35 now
    // reaches the band above it (0..0.25), so the test moves out of the zone.
    const s = [strip(0.0, 0.25), strip(0.5, 0.25)];
    expect(joinRows([{ y: 0.9, height: 0.02 }], s)).toEqual([null]);
  });

  it("a centre between bands takes the nearer band above, inside the zone", () => {
    const s = [strip(0.0, 0.25), strip(0.5, 0.25)];
    expect(joinRows([{ y: 0.35, height: 0.1 }], s)).toEqual([s[0]]); // centre 0.4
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

describe("joinRows search zone (-3.0 / +2.0 text heights)", () => {
  // Text row: y 0.5, height 0.04 -> centre 0.52, zone [0.38, 0.62].
  const text = { y: 0.5, height: 0.04 };

  it("joinRows claims a band above the text inside the zone", () => {
    const s = [strip(0.3, 0.1)]; // 0.3..0.4: centre 0.35, overlaps the zone at 0.38..0.4
    expect(joinRows([text], s)).toEqual([s[0]]);
  });

  it("a band entirely above the zone is not claimed", () => {
    expect(joinRows([text], [strip(0.2, 0.1)])).toEqual([null]); // ends at 0.3
  });

  it("a band below the text is not claimed, even inside the zone", () => {
    // Rune strips sit above their reward text; one below belongs to the next row.
    expect(joinRows([text], [strip(0.56, 0.04)])).toEqual([null]);
  });

  it("the band containing the centre beats a nearer band above", () => {
    const s = [strip(0.38, 0.1), strip(0.45, 0.2)]; // second contains 0.52
    expect(joinRows([text], s)).toEqual([s[1]]);
  });

  it("with no containing band, the nearest band above wins", () => {
    const s = [strip(0.3, 0.05), strip(0.4, 0.05)]; // centres 0.325 and 0.425
    expect(joinRows([text], s)).toEqual([s[1]]);
  });

  it("the at-most-once rule still applies to a band claimed from above", () => {
    const s = [strip(0.3, 0.1)];
    const r = joinRows(
      [
        { y: 0.5, height: 0.04 }, // centre 0.52
        { y: 0.4, height: 0.04 }, // centre 0.42, nearer to 0.35
      ],
      s,
    );
    expect(r).toEqual([null, s[0]]);
  });
});
