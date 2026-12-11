import { describe, it, expect } from "vitest";
import {
  nextOcrStatus,
  type OcrStatus,
} from "@/web/expedition-check/scan-status";

describe("nextOcrStatus", () => {
  it("returns prev untouched for a skipped reply, even when prev has an error", () => {
    const prev: OcrStatus = { error: "boom", language: "English", at: 1 };
    expect(nextOcrStatus(prev, { skipped: true }, 9)).toBe(prev);
    expect(nextOcrStatus(null, { skipped: true }, 9)).toBeNull();
  });

  it("an error reply sets the error and keeps the known language", () => {
    const prev: OcrStatus = { language: "English", at: 1 };
    expect(nextOcrStatus(prev, { error: "no engine" }, 5)).toEqual({
      error: "no engine",
      language: "English",
      at: 5,
    });
    expect(nextOcrStatus(null, { error: "x" }, 5)).toEqual({
      error: "x",
      language: undefined,
      at: 5,
    });
  });

  it("a success with a language clears a previous error", () => {
    const prev: OcrStatus = { error: "boom", language: "English", at: 1 };
    expect(nextOcrStatus(prev, { engineLanguage: "Norwegian" }, 7)).toEqual({
      language: "Norwegian",
      error: undefined,
      at: 7,
    });
  });

  it("a success without a language keeps the old one and clears the error", () => {
    const prev: OcrStatus = { error: "boom", language: "English", at: 1 };
    expect(nextOcrStatus(prev, {}, 8)).toEqual({
      language: "English",
      error: undefined,
      at: 8,
    });
  });
});
