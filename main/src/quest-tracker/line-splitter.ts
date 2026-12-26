// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Turns raw file chunks into complete text lines for the quest-tracker log reader.
// Origin: written for this fork; upstream's GameLogWatcher splits each read on its own,
// so a line cut by a read boundary arrives as two broken halves. This carries the
// partial tail (and half a UTF-8 character) over to the next push. No code copied from
// any other tool.
// Read notes/quest-tracker/SOURCES.md before updating.

import { StringDecoder } from "string_decoder";

export class LineSplitter {
  private decoder = new StringDecoder("utf8");
  private tail = "";

  /** Complete lines in this chunk; `\r` stripped, empty lines dropped. */
  push(chunk: Buffer): string[] {
    const text = this.tail + this.decoder.write(chunk);
    const parts = text.split("\n");
    // The last piece has no newline yet (it may be ""), so it waits for the next push.
    this.tail = parts.pop()!;
    const lines: string[] = [];
    for (const part of parts) {
      const line = part.replace(/\r/g, "");
      if (line.length) lines.push(line);
    }
    return lines;
  }
}
