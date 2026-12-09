// Tests for the settings page's pure edits. Invented names only.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect } from "vitest";
import {
  resetTicks,
  forgetCharacter,
  restoreCharacter,
  activeCharacters,
  mergeKnown,
} from "@/web/quest-tracker/settings-edit";

function make() {
  return {
    known: ["Testa", "Brannoch"],
    forgotten: [] as string[],
    overrides: {
      Testa: { items: {}, assign: { a: "b" } },
      Brannoch: { items: {}, assign: {} },
    },
  };
}

describe("settings-edit", () => {
  it("resetTicks deletes only that character's overrides", () => {
    const w = make();
    resetTicks(w, "Testa");
    expect(Object.keys(w.overrides)).toEqual(["Brannoch"]);
    expect(w.known).toEqual(["Testa", "Brannoch"]);
    expect(w.forgotten).toEqual([]);
  });

  it("forgetCharacter resets, hides, and does not duplicate", () => {
    const w = make();
    forgetCharacter(w, "Testa");
    forgetCharacter(w, "Testa");
    expect(w.overrides).not.toHaveProperty("Testa");
    expect(w.forgotten).toEqual(["Testa"]);
    expect(activeCharacters(w)).toEqual(["Brannoch"]);
  });

  it("restoreCharacter brings the name back without ticks", () => {
    const w = make();
    forgetCharacter(w, "Testa");
    restoreCharacter(w, "Testa");
    expect(w.forgotten).toEqual([]);
    expect(activeCharacters(w)).toEqual(["Testa", "Brannoch"]);
    expect(w.overrides).not.toHaveProperty("Testa");
  });

  it("is harmless for an unknown name", () => {
    const w = make();
    resetTicks(w, "Ölvir");
    restoreCharacter(w, "Ölvir");
    expect(Object.keys(w.overrides)).toHaveLength(2);
  });
});

describe("mergeKnown", () => {
  it("keeps existing names first, appends new ones, no duplicates", () => {
    expect(mergeKnown(["Testa", "Brannoch"], ["Brannoch", "Ölvir", "Ölvir"])).toEqual([
      "Testa",
      "Brannoch",
      "Ölvir",
    ]);
  });
  it("does not shrink the list when the incoming one is partial", () => {
    expect(mergeKnown(["Testa", "Brannoch"], [])).toEqual(["Testa", "Brannoch"]);
  });
});
