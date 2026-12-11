import { describe, it, expect } from "vitest";
import { ocrErrorMessage } from "../../src/shortcuts/ocr-error";

describe("ocrErrorMessage", () => {
  it("drops the Error: prefix and keeps the message", () => {
    const msg =
      "No OCR engine available for the user profile languages. Optical character recognition.";
    expect(ocrErrorMessage(new Error(msg))).toBe(msg);
  });

  it("accepts strings and unknown values", () => {
    expect(ocrErrorMessage("plain string")).toBe("plain string");
    expect(ocrErrorMessage(undefined)).toBe("Unknown OCR error");
  });

  it("collapses whitespace and newlines", () => {
    expect(ocrErrorMessage(new Error("a\r\n  b\n\n\tc"))).toBe("a b c");
  });

  it("cuts a very long message to at most 300 chars, ending in an ellipsis", () => {
    const out = ocrErrorMessage(new Error("x".repeat(2000)));
    expect(out.length).toBeLessThanOrEqual(300);
    expect(out.endsWith("…")).toBe(true);
  });

  it("leaves a message of exactly 300 chars alone", () => {
    const s = "y".repeat(300);
    expect(ocrErrorMessage(s)).toBe(s);
  });
});
