// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Kept apart from WindowsOcr.ts so tests can import it without Electron.

// PowerShell 5.1's `ConvertTo-Json -Compress` (windows-ocr-recognize.ps1) leaves
// C0 control characters unescaped inside strings. Observed on a real capture: a
// raw BEL (0x07) in the line `r-<BEL>e4 IX Thrud's Might`, which made a bare
// JSON.parse throw "Bad control character in string literal" and failed the
// whole price check. Raw \t \n \r are left alone: outside strings they are valid
// JSON whitespace (e.g. the trailing CRLF), and the bridge emits none inside one.
// A no-op (same string back) when no such character is present.
export function escapeControlChars(json: string): string {
  // eslint-disable-next-line no-control-regex
  return json.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, (c) =>
    "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}
