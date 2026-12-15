// Tests for the undo button's tooltip parts (descriptor -> i18n key + data text).
// Origin: written for this fork (owner fixes after the browser check, O2); ids come from mini-data.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { undoLabel } from "@/web/quest-tracker/view/undo-label";
import { miniData } from "./support/mini-data";

const index = indexQuestData(miniData());
const lookup = () => null;

describe("undoLabel", () => {
  it("names the buff for a hand 'taken' and 'not taken'", () => {
    expect(
      undoLabel(index, { kind: "buff", id: "cold", done: true }, lookup),
    ).toEqual({ key: "undo_buff_done", args: ["+10% to Cold Resistance"] });
    expect(
      undoLabel(index, { kind: "buff", id: "cold", done: false }, lookup),
    ).toEqual({ key: "undo_buff_open", args: ["+10% to Cold Resistance"] });
  });

  it("names the reward and the buff for an assignment", () => {
    expect(
      undoLabel(
        index,
        { kind: "assign", buffId: "spirit", reward: "+30 to Spirit" },
        lookup,
      ),
    ).toEqual({
      key: "undo_assign",
      args: ["+30 to Spirit", "+30 to Spirit"],
    });
  });

  it("names the reward when an assignment was cleared", () => {
    expect(
      undoLabel(index, { kind: "assign", buffId: null, reward: "+30 to Spirit" }, lookup),
    ).toEqual({ key: "undo_unassign", args: ["+30 to Spirit"] });
  });

  it("falls back to the buff's generated text when the reward has none", () => {
    const r = undoLabel(
      index,
      { kind: "assign", buffId: "pts-a", reward: null },
      lookup,
    );
    expect(r.key).toBe("undo_assign");
    expect(r.args[0]).toBe(r.args[1]);
  });

  it("uses the id when the data no longer has it", () => {
    expect(
      undoLabel(index, { kind: "buff", id: "gone", done: true }, lookup).args,
    ).toEqual(["gone"]);
  });
});
