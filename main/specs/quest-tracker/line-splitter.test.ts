// Tests for the quest tracker's line splitter. Origin: written for this fork; the
// cases are the read-boundary hazards upstream's GameLogWatcher does not handle.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect } from "vitest";
import { LineSplitter } from "../../src/quest-tracker/line-splitter";

describe("LineSplitter", () => {
  it("carries a partial line across pushes", () => {
    const s = new LineSplitter();
    expect(s.push(Buffer.from("a\nb"))).toEqual(["a"]);
    expect(s.push(Buffer.from("c\n"))).toEqual(["bc"]);
  });

  it("keeps a multibyte name split across chunks", () => {
    const bytes = Buffer.from("Ölvir has\n");
    const s = new LineSplitter();
    // Ö is 2 bytes in UTF-8; cut between them.
    expect(s.push(bytes.subarray(0, 1))).toEqual([]);
    expect(s.push(bytes.subarray(1))).toEqual(["Ölvir has"]);
  });

  it("handles CRLF split between chunks", () => {
    const s = new LineSplitter();
    expect(s.push(Buffer.from("x\r"))).toEqual([]);
    expect(s.push(Buffer.from("\ny\r\n"))).toEqual(["x", "y"]);
  });

  it("drops empty lines", () => {
    const s = new LineSplitter();
    expect(s.push(Buffer.from("\r\n\r\nz\r\n"))).toEqual(["z"]);
  });
});
