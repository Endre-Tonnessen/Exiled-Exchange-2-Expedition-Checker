// Tests for buff label text (data text first, else a generated one with the kind's translation).
// Origin: written for this fork (quest tracker Phase 3); names are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { buffText, kindLabel, statusNote } from "@/web/quest-tracker/view/labels";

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
  it("names every option of a pick-unknown group", () => {
    const row = {
      text: "Mira Vale",
      amount: 3,
      kind: "testa",
      oneOf: [
        { text: "Mira Vale", amount: 3, kind: "testa" },
        { text: null, amount: 2, kind: "testa" },
      ],
    };
    expect(buffText(row, lookup, (o) => `one of: ${o}`)).toBe(
      "one of: Mira Vale / +2 Testa points",
    );
  });
  it("labels only unconfirmed, with the hint", () => {
    const tr = (k: string) =>
      ({
        unconfirmed: "unconfirmed",
        unconfirmed_hint: "the log can't confirm this one",
      })[k] ?? k;
    expect(statusNote("unconfirmed", tr)).toEqual({
      label: "unconfirmed",
      hint: "the log can't confirm this one",
    });
    for (const st of ["collected", "missed", "here", "ahead"] as const)
      expect(statusNote(st, tr)).toBeNull();
  });
});
