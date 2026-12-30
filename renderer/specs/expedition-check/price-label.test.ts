// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import { describe, it, expect } from "vitest";
import { isMirrorDream, priceLabel } from "@/web/expedition-check/price-label";
import { parseLine } from "@/web/expedition-check/parsing";

const row = (text: string, priceText: string) => {
  const { quantity, label } = parseLine(text)!;
  return { quantity, displayName: label, priceText };
};

describe("priceLabel", () => {
  it("dreams big about the reward nobody can price", () => {
    expect(priceLabel(row("5x Random Currency", "?"))).toBe("5x mirror of kalandra");
  });

  it("still dreams when OCR read a stray mark beside the name", () => {
    expect(isMirrorDream(row("5x Random Currency.", "?"))).toBe(true);
  });

  it("shows a real price when there is one", () => {
    expect(priceLabel(row("5x Random Currency", "3 div"))).toBe("3 div");
  });

  it("leaves every other unpriced reward at ?", () => {
    expect(priceLabel(row("1x Random Unique Belt", "?"))).toBe("?");
    expect(priceLabel(row("5x Exalted Orb", "?"))).toBe("?");
  });

  it("only dreams while there is no price, so a real one keeps its own colour", () => {
    expect(isMirrorDream(row("5x Random Currency", "?"))).toBe(true);
    expect(isMirrorDream(row("5x Random Currency", "3 div"))).toBe(false);
  });
});
