// Tests for the Guide's jump banner state (offer / dismissed / done-with-undo).
// Origin: written for this fork (PHASE_3 final fixes, F1); invented names only.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import {
  jumpBanner,
  reconcileJumpUi,
  type JumpUi,
} from "@/web/quest-tracker/view/jump-banner";

const none: JumpUi = { done: null, dismissed: null };

describe("jumpBanner", () => {
  it("shows the offer while open", () => {
    expect(jumpBanner({ count: 3 }, "Testa", none)).toEqual({
      kind: "offer",
      count: 3,
    });
  });
  it("hides a dismissed offer of the same count only", () => {
    const ui: JumpUi = { done: null, dismissed: 3 };
    expect(jumpBanner({ count: 3 }, "Testa", ui)).toBeNull();
    expect(jumpBanner({ count: 4 }, "Testa", ui)).toEqual({
      kind: "offer",
      count: 4,
    });
  });
  it("shows the done state with its count for the same character", () => {
    const ui: JumpUi = {
      done: { character: "Testa", count: 2 },
      dismissed: null,
    };
    expect(jumpBanner(null, "Testa", ui)).toEqual({ kind: "done", count: 2 });
    expect(jumpBanner(null, "Other", ui)).toBeNull();
  });
  it("shows nothing without offer or done", () => {
    expect(jumpBanner(null, "Testa", none)).toBeNull();
  });
});

describe("reconcileJumpUi", () => {
  it("forgets a dismissal once the offer is gone, so a returning offer shows", () => {
    const ui: JumpUi = { done: null, dismissed: 3 };
    const gone = reconcileJumpUi(ui, null, "Testa");
    expect(gone.dismissed).toBeNull();
    expect(jumpBanner({ count: 3 }, "Testa", gone)).not.toBeNull();
  });
  it("keeps a dismissal while the same offer stays, drops it when the count changes", () => {
    const ui: JumpUi = { done: null, dismissed: 3 };
    expect(reconcileJumpUi(ui, { count: 3 }, "Testa").dismissed).toBe(3);
    expect(reconcileJumpUi(ui, { count: 5 }, "Testa").dismissed).toBeNull();
  });
  it("ends the done state when a new offer arrives or the character changes", () => {
    const ui: JumpUi = {
      done: { character: "Testa", count: 2 },
      dismissed: null,
    };
    expect(reconcileJumpUi(ui, { count: 1 }, "Testa").done).toBeNull();
    expect(reconcileJumpUi(ui, null, "Other").done).toBeNull();
    expect(reconcileJumpUi(ui, null, "Testa").done).toEqual(ui.done);
  });
});
