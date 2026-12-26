import { describe, it, expect } from "vitest";
import { splitRowQuantity } from "@/web/expedition-check/row-text";
import { parseLine } from "@/web/expedition-check/parsing";
import { normalizeComboRowText } from "@/web/expedition-check/rune-identity";

// FINDINGS B5/B6/B7: one splitter feeds both the price path and the rune path.

describe("splitRowQuantity: glued digit, count versus letter misread (B7 vs B6)", () => {
  it("reads a digit glued to a Title-case name as a count (B7)", () => {
    expect(splitRowQuantity("5Exalted Orb")).toEqual({
      quantity: 5,
      explicitQuantity: true,
      rest: "Exalted Orb",
    });
    expect(splitRowQuantity("1Chaos Orb")).toMatchObject({
      quantity: 1,
      explicitQuantity: true,
      rest: "Chaos Orb",
    });
    // 3 is outside the 0/1/5/8 fold set: it can only be a count.
    expect(splitRowQuantity("3Divine Orb")).toMatchObject({
      quantity: 3,
      rest: "Divine Orb",
    });
  });

  it("reads a digit glued to an ALL-CAPS word as a misread letter (B6)", () => {
    expect(splitRowQuantity("0RB OF ALCHEMY")).toEqual({
      quantity: 1,
      explicitQuantity: false,
      rest: "ORB OF ALCHEMY",
    });
    expect(splitRowQuantity("8LOODY RUNE")).toMatchObject({
      explicitQuantity: false,
      rest: "BLOODY RUNE",
    });
  });

  it("never reads a glued 0 as a count: it is the O misread", () => {
    expect(splitRowQuantity("0Rb Of Alchemy")).toMatchObject({
      quantity: 1,
      explicitQuantity: false,
    });
    expect(parseLine("0Rb Of Alchemy")).toMatchObject({
      quantity: 1,
      name: "orb of alchemy",
    });
  });

  it("reads a digit glued to a lowercase word as a misread letter", () => {
    // A misread replaces a word's first letter and the rest keeps its own
    // case, so a lowercase remainder is a word body ("5ulphur" = Sulphur).
    expect(splitRowQuantity("5ulphur Gem")).toMatchObject({
      explicitQuantity: false,
      rest: "sulphur Gem",
    });
  });

  it("leaves a glued digit that folds to nothing alone", () => {
    expect(splitRowQuantity("3chaos orb")).toMatchObject({
      explicitQuantity: false,
      rest: "3chaos orb",
    });
  });
});

describe("splitRowQuantity: markers and junk (B5)", () => {
  it("finds an Nx marker after leading junk", () => {
    expect(splitRowQuantity("e l8 n 1x the greatwolf s rune")).toEqual({
      quantity: 1,
      explicitQuantity: true,
      rest: "the greatwolf s rune",
    });
  });

  it("reads '3 x' with a space", () => {
    expect(splitRowQuantity("3 x Divine Orb")).toMatchObject({
      quantity: 3,
      rest: "Divine Orb",
    });
  });

  it("reads a lone l, I or | before the x as 1", () => {
    for (const p of ["lx", "Ix", "|x"]) {
      expect(splitRowQuantity(`${p} Chaos Orb`)).toEqual({
        quantity: 1,
        explicitQuantity: true,
        rest: "Chaos Orb",
      });
    }
  });

  it("drops a bare lead token without reading a count", () => {
    for (const p of ["1", "I", "l", "O", "1 1", "b l38"]) {
      expect(splitRowQuantity(`${p} Chaos Orb`)).toEqual({
        quantity: 1,
        explicitQuantity: false,
        rest: "Chaos Orb",
      });
    }
  });

  it("does NOT read 'x as 1 and drops the wreck (RH 1280 test01)", () => {
    expect(splitRowQuantity("'x Regal Orb")).toEqual({
      quantity: 1,
      explicitQuantity: false,
      rest: "Regal Orb",
    });
  });

  it("drops a garbled DIX marker but keeps 'Perfect'", () => {
    expect(splitRowQuantity("DIX Warding Rune").rest).toBe("Warding Rune");
    expect(splitRowQuantity("Perfect Chaos Orb").rest).toBe(
      "Perfect Chaos Orb",
    );
  });
});

describe("both paths agree on the same split", () => {
  const cases: [string, number, string][] = [
    ["5Exalted Orb", 5, "exalted orb"],
    ["0RB OF ALCHEMY", 1, "orb of alchemy"],
    ["1 Exalted Orb", 1, "exalted orb"],
    ["I Chaos Orb", 1, "chaos orb"],
    ["e l8 n 1x the greatwolf s rune of willpower", 1, "the greatwolf s rune of willpower"],
    ["3 x Divine Orb", 3, "divine orb"],
  ];
  for (const [raw, qty, name] of cases) {
    it(JSON.stringify(raw), () => {
      const price = parseLine(raw);
      expect(price).toMatchObject({ quantity: qty, name });
      const rune = normalizeComboRowText(raw);
      expect(rune.quantity ?? 1).toBe(qty);
      expect(rune.key).toBe(name.replace(/[^a-z0-9]/g, ""));
    });
  }
});

// FINDINGS R60: rune icons read as text in front of the count, on a real 4K scan.
describe("splitRowQuantity: junk that starts with punctuation", () => {
  it("finds the lone-stroke count behind it", () => {
    expect(splitRowQuantity("[_&l lx Craiceann's Rune of Warding")).toEqual({
      quantity: 1,
      explicitQuantity: true,
      rest: "Craiceann's Rune of Warding",
    });
  });

  it("is dropped when no count follows, like junk that starts with a letter", () => {
    expect(splitRowQuantity("[_&l Craiceann's Rune of Warding")).toEqual({
      quantity: 1,
      explicitQuantity: false,
      rest: "Craiceann's Rune of Warding",
    });
  });

  it("a stroke and x behind a real word is not a count", () => {
    expect(splitRowQuantity("Orb lx Alchemy")).toMatchObject({ explicitQuantity: false, rest: "Orb lx Alchemy" });
  });
});
