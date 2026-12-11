import { describe, expect, it } from "vitest";
import { escapeControlChars } from "../../src/vision/ocr-json";

const parse = (s: string) => JSON.parse(escapeControlChars(s));

describe("escapeControlChars", () => {
  it("lets a raw BEL inside a string parse and keeps the char", () => {
    const raw = `{"ok":true,"lines":[{"text":"r-\u0007e4 IX Thrud's Might"}]}`;
    expect(() => JSON.parse(raw)).toThrow();
    expect(parse(raw).lines[0].text).toBe("r-\u0007e4 IX Thrud's Might");
  });

  it("returns plain output unchanged", () => {
    const raw = `{"ok":true,"lines":[{"text":"4x Chaos Orb \\"x\\" \\\\ é"}]}`;
    expect(escapeControlChars(raw)).toBe(raw);
  });

  it("still parses with a trailing CRLF", () => {
    expect(parse(`{"ok":true}\r\n`)).toEqual({ ok: true });
  });
});
