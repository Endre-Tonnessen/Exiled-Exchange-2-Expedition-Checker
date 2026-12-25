// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// A PowerShell failure can carry a whole stderr dump (stack frames, hundreds of
// lines). The widget shows this text next to the game panel, so it is cut to
// something that stays readable; the full text still goes to the log.
const MAX_OCR_ERROR_CHARS = 300;

export function ocrErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : e == null ? "" : String(e);
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length === 0) return "Unknown OCR error";
  return text.length > MAX_OCR_ERROR_CHARS
    ? text.slice(0, MAX_OCR_ERROR_CHARS - 1) + "…"
    : text;
}
