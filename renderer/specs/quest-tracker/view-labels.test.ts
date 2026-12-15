// Tests for buff label text (data text first, else a generated one with the kind's translation).
// Origin: written for this fork (quest tracker Phase 3); names are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { buffText, kindLabel } from "@/web/quest-tracker/view/labels";

const lookup = (k: string) => (k === "testa" ? "Testa points" : null);

describe("labels", () => {
  it("uses the translation, else the kind id", () => {
    expect(kindLabel("testa", lookup)).toBe("Testa points");
    expect(kindLabel("brannoch", lookup)).toBe("brannoch");
  });
  it("prefers the data text over the generated one", () => {
    expect(
      buffText({ text: "Mira Vale", amount: 3, kind: "testa" }, lookup),
    ).toBe("Mira Vale");
    expect(buffText({ text: null, amount: 3, kind: "testa" }, lookup)).toBe(
      "+3 Testa points",
    );
  });
  it("names every option of a choice row with no pick, the pick once there is one", () => {
    const row = {
      text: "Mira Vale",
      amount: 3,
      kind: "testa",
      options: [
        { id: "a", picked: false, text: "Mira Vale", amount: 3, kind: "testa" },
        { id: "b", picked: false, text: null, amount: 2, kind: "testa" },
      ],
    };
    expect(buffText(row, lookup, (o) => `one of: ${o}`)).toBe(
      "one of: Mira Vale / +2 Testa points",
    );
    row.options[0].picked = true;
    expect(buffText(row, lookup, (o) => `one of: ${o}`)).toBe("Mira Vale");
  });
});
