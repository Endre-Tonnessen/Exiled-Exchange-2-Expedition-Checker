// Dev strip summaries. Origin: written for this fork; names invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { describeEvent, summariseDrift } from "@/web/quest-tracker/dev/summary";

describe("describeEvent", () => {
  it("names the kind and its main fields", () => {
    expect(
      describeEvent({
        at: null,
        kind: "received",
        name: "Testa",
        stat: "+5 Spirit",
      }),
    ).toBe("received Testa: +5 Spirit");
    expect(
      describeEvent({
        at: null,
        kind: "level",
        name: "Testa",
        cls: "Witch",
        level: 3,
      }),
    ).toBe("level Testa Witch 3");
    expect(describeEvent({ at: null, kind: "boundary", cause: "launch" })).toBe(
      "boundary launch",
    );
  });
});

describe("summariseDrift", () => {
  it("leaves out zero counts", () => {
    const out = summariseDrift({
      "0.4": {
        unknownCodes: {},
        unmatchedTexts: {},
        unattributedPoints: 0,
        parserFailures: 0,
      },
      "0.5": {
        unknownCodes: { G9_1: 2 },
        unmatchedTexts: { x: 1, y: 1 },
        unattributedPoints: 3,
        parserFailures: 1,
      },
    });
    expect(out[0]).toEqual({ version: "0.4", parts: [] });
    expect(out[1].parts).toEqual([
      "unknown codes: G9_1",
      "unmatched texts: 2",
      "unattributed points: 3",
      "parser failures: 1",
    ]);
  });
});
