import { describe, it, expect } from "vitest";
import {
  emptyReason,
  nextOcrStatus,
  ocrStatusLine,
  runeReplyToShow,
  showFitBoxHint,
  type OcrStatus,
} from "@/web/expedition-check/scan-status";

describe("emptyReason", () => {
  it("no OCR lines at all is no-text", () => {
    expect(emptyReason(0)).toBe("no-text");
  });

  it("text without reward rows is no-reward-rows", () => {
    expect(emptyReason(3)).toBe("no-reward-rows");
  });
});

describe("runeReplyToShow", () => {
  const shown = { pressTime: 1 };
  const latest = { pressTime: 2 };

  it("waits for the text of its own scan, whichever reply comes first", () => {
    expect(runeReplyToShow(latest, shown, 1)).toBe(shown);
    expect(runeReplyToShow(latest, shown, 2)).toBe(latest);
  });

  it("a scan whose text was not accepted (the panel closing) changes nothing", () => {
    expect(runeReplyToShow({ pressTime: 3 }, shown, 1)).toBe(shown);
  });

  it("nothing to show before the first pair is complete", () => {
    expect(runeReplyToShow(latest, null, null)).toBe(null);
    expect(runeReplyToShow(null, null, 1)).toBe(null);
  });
});

describe("showFitBoxHint", () => {
  const base = {
    trackRunes: true,
    pricedRows: 2,
    runeReply: { pressTime: 5, rows: 0 },
    pricedPressTime: 5 as number | null,
    allUnread: false,
  };

  it("shows when rows were found but no priced row's frames could be read", () => {
    const found = { ...base, runeReply: { pressTime: 5, rows: 2 } };
    expect(showFitBoxHint({ ...found, allUnread: true })).toBe(true);
    expect(showFitBoxHint(found)).toBe(false);
  });

  it("shows only when runes are on, prices exist and the same press' rune reply had zero rows", () => {
    expect(showFitBoxHint(base)).toBe(true);
  });

  it("stays hidden when rune tracking is off", () => {
    expect(showFitBoxHint({ ...base, trackRunes: false })).toBe(false);
  });

  it("stays hidden until a rune reply arrived (null)", () => {
    expect(showFitBoxHint({ ...base, runeReply: null })).toBe(false);
  });

  it("stays hidden with no priced rows", () => {
    expect(showFitBoxHint({ ...base, pricedRows: 0 })).toBe(false);
  });

  it("stays hidden when the detector found rows", () => {
    expect(
      showFitBoxHint({ ...base, runeReply: { pressTime: 5, rows: 1 } }),
    ).toBe(false);
  });

  it("stays hidden when the rune reply belongs to another press", () => {
    expect(
      showFitBoxHint({ ...base, runeReply: { pressTime: 4, rows: 0 } }),
    ).toBe(false);
  });

  it("stays hidden while the priced rows have no press yet (null)", () => {
    expect(showFitBoxHint({ ...base, pricedPressTime: null })).toBe(false);
  });

  it("stays hidden when the region was too small to analyse", () => {
    expect(
      showFitBoxHint({
        ...base,
        runeReply: {
          pressTime: 5,
          rows: 0,
          diagnostic: "Capture region is too small to analyse.",
        },
      }),
    ).toBe(false);
  });

  it("stays hidden when OpenCV could not be loaded", () => {
    expect(
      showFitBoxHint({
        ...base,
        runeReply: {
          pressTime: 5,
          rows: 0,
          diagnostic: "OpenCV could not be loaded: missing dll",
        },
      }),
    ).toBe(false);
  });

  it("shows for the detector's no-rows diagnostic", () => {
    expect(
      showFitBoxHint({
        ...base,
        runeReply: {
          pressTime: 5,
          rows: 0,
          diagnostic:
            "No reward rows found in a 400x600px region. If the Combinations panel is open, the calibrated region probably does not line up with it.",
        },
      }),
    ).toBe(true);
  });

  it("shows when the reply carries no diagnostic", () => {
    expect(
      showFitBoxHint({
        ...base,
        runeReply: { pressTime: 5, rows: 0, diagnostic: undefined },
      }),
    ).toBe(true);
  });
});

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

describe("ocrStatusLine", () => {
  it("no scan yet is unknown", () => {
    expect(ocrStatusLine(null)).toEqual({ key: "ocr_status_unknown" });
  });

  it("an error wins over a known language", () => {
    expect(ocrStatusLine({ error: "x", language: "English", at: 1 })).toEqual({
      key: "ocr_status_failed",
      arg: "x",
    });
  });

  it("a language without an error is ok", () => {
    expect(ocrStatusLine({ language: "English", at: 1 })).toEqual({
      key: "ocr_status_ok",
      arg: "English",
    });
  });

  it("a success that named no language is unknown", () => {
    expect(ocrStatusLine({ at: 1 })).toEqual({ key: "ocr_status_unknown" });
  });
});
