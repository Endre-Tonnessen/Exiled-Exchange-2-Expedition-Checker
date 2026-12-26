// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import { shallowRef, type ShallowRef } from "vue";

export interface OcrStatus {
  language?: string;
  error?: string;
  at: number;
}

// Module-level on purpose: the widget and the settings panel render in the same
// renderer page, so one ref lets settings show what the last real scan said
// without a second IPC channel.
export const ocrStatus: ShallowRef<OcrStatus | null> = shallowRef(null);

export type EmptyReason = "no-text" | "no-reward-rows";

// Why a hotkey scan produced no rows: zero OCR lines means the region shows
// nothing readable (wrong place, blank capture); any lines mean text was read
// but none of it parsed as a reward row. Each points at a different fix, which
// one shared message could not (R32).
export function emptyReason(lineCount: number): EmptyReason {
  return lineCount === 0 ? "no-text" : "no-reward-rows";
}

// Rune results change on screen only together with the text of the same scan. The rune
// reply comes first (about 7 ms against 300), and on the scan after the panel closes it is
// empty while the prices are still held for a second empty scan: shown at once, it made the
// runes flash to "runes ?". It also put a new panel's gilding on the old panel's names.
export function runeReplyToShow<T extends { pressTime: number }>(
  latest: T | null,
  shown: T | null,
  pricedPressTime: number | null,
): T | null {
  return latest !== null && latest.pressTime === pricedPressTime ? latest : shown;
}

// The "fit the box" hint. Prices resolving while the rune detector returns
// zero rows is the signature of a region too wide for the locator to find the
// panel's frame. `runeReplyRows` is null until a rune reply arrives for the
// current panel, so a slow or failed detection never shows a false hint.
// Both replies of one press carry the same pressTime (main sends it on both),
// so matching on it ties the zero to the rows on screen: a zero-row reply from
// an earlier poll or a closed panel can't colour a newer panel, and the rune
// reply may arrive before or after the text one.
// Zero rows with another diagnostic ("Capture region is too small", "OpenCV
// could not be loaded") has a different cause, and blaming the region width
// would mislead. This matches the "No reward rows found" prefix of the string
// in RuneDetector.ts, so change one and check the other.
// `allUnread`: rows were found, but every priced one says "runes ?". A box running
// past the rows does that too (FINDINGS R64).
export function showFitBoxHint(o: {
  trackRunes: boolean;
  pricedRows: number;
  runeReply: { pressTime: number; rows: number; diagnostic?: string } | null;
  pricedPressTime: number | null;
  allUnread: boolean;
}): boolean {
  return (
    o.trackRunes &&
    o.pricedRows > 0 &&
    o.runeReply !== null &&
    o.pricedPressTime !== null &&
    o.runeReply.pressTime === o.pricedPressTime &&
    (o.runeReply.rows === 0 || o.allUnread) &&
    (o.runeReply.diagnostic === undefined ||
      o.runeReply.diagnostic.startsWith("No reward rows found"))
  );
}

// Pure so the three rules are testable without the widget:
// - a `skipped` reply (game not in front) is no information: neither sets nor
//   clears an error, or opening settings would hide a broken check;
// - an error keeps the last known language so settings can still name it;
// - the next real success clears the error.
export function nextOcrStatus(
  prev: OcrStatus | null,
  reply: { skipped?: boolean; error?: string; engineLanguage?: string },
  now: number,
): OcrStatus | null {
  if (reply.skipped) return prev;
  if (reply.error) {
    return { error: reply.error, language: prev?.language, at: now };
  }
  return {
    language: reply.engineLanguage ?? prev?.language,
    error: undefined,
    at: now,
  };
}

// What the settings panel says about OCR. Error wins over language: a broken
// check must not read as healthy because an earlier scan named a language.
// A success with no language (engine didn't report one) says nothing useful,
// so it shows the same "not run yet" prompt rather than an empty "OCR: ".
export function ocrStatusLine(s: OcrStatus | null): {
  key: "ocr_status_ok" | "ocr_status_failed" | "ocr_status_unknown";
  arg?: string;
} {
  if (s?.error) return { key: "ocr_status_failed", arg: s.error };
  if (s?.language) return { key: "ocr_status_ok", arg: s.language };
  return { key: "ocr_status_unknown" };
}
