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
  it("names the objective for a tick and an untick", () => {
    expect(
      undoLabel(index, { kind: "tick", id: "o-G1_1", done: true }, lookup),
    ).toEqual({ key: "undo_tick", args: ["Do G1_1"] });
    expect(
      undoLabel(index, { kind: "tick", id: "o-G1_1", done: false }, lookup),
    ).toEqual({ key: "undo_untick", args: ["Do G1_1"] });
  });

  it("names the quest for a toggle", () => {
    const q = index.questById.get("q-auto")!;
    expect(
      undoLabel(index, { kind: "quest", id: "q-auto", done: true }, lookup),
    ).toEqual({ key: "undo_quest_done", args: [q.name] });
    expect(
      undoLabel(index, { kind: "quest", id: "q-auto", done: false }, lookup),
    ).toEqual({ key: "undo_quest_open", args: [q.name] });
  });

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

  it("uses the ids when the data no longer has them", () => {
    expect(
      undoLabel(index, { kind: "tick", id: "gone", done: true }, lookup).args,
    ).toEqual(["gone"]);
    expect(
      undoLabel(index, { kind: "quest", id: "gone", done: true }, lookup).args,
    ).toEqual(["gone"]);
  });

  it("gives the step count for a jump", () => {
    expect(undoLabel(index, { kind: "jump", count: 3 }, lookup)).toEqual({
      key: "undo_jump",
      args: ["3"],
    });
  });
});
