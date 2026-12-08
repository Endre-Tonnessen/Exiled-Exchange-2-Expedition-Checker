// Local-only parse check over the owner's real Client.txt: for every line main's
// reader would forward (isQuestLogMarker), does parseLine turn it into an event?
// DESIGN.md §9 wants the failure count at ~0 before Phase 2. Prints COUNTS and
// MASKED shapes only (letters → x, digits → 9, the marker phrase kept), never a log
// line. Skipped when the file is absent (CI, fresh clones). Origin: written for this
// fork. Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect } from "vitest";
import { createReadStream, existsSync } from "fs";
import path from "path";
import { createInterface } from "readline";
import { QUEST_LOG_MARKERS } from "@ipc/quest-log";
import { parseLine } from "@/web/quest-tracker/log/parse-line";

const logPath =
  process.env.EE2_QT_LOG ??
  path.resolve(__dirname, "../../../own/Logs/Client.txt");

// Same prefix as parse-line.ts; only used to find the text after it.
const PREFIX =
  /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2} \d+ [a-f0-9]+ \[\S+ \S+ \S+\] (.*)$/;
// Kinds whose real lines always start with ": " after the prefix; anything else
// carrying their phrase is chat quoting it.
const SYSTEM_MARKERS = new Set([
  "has received",
  "has lost",
  "Skill Point",
  "is now level",
  "has joined the area",
  "has left the area",
]);

function mask(text: string, marker: string): string {
  return text
    .split(marker)
    .map((part) => part.replace(/[A-Za-z]/g, "x").replace(/\d/g, "9"))
    .join(marker);
}

interface Count {
  total: number;
  parsed: number;
  chatLike: number;
  failed: number;
  shapes: string[];
}

describe.runIf(existsSync(logPath))("real log: marker lines parse (local)", () => {
  it("every non-chat marker line becomes an event", async () => {
    const counts = new Map<string, Count>(
      QUEST_LOG_MARKERS.map((m) => [
        m,
        { total: 0, parsed: 0, chatLike: 0, failed: 0, shapes: [] },
      ]),
    );
    const lines = createInterface({
      input: createReadStream(logPath, { encoding: "utf8" }),
      crlfDelay: Infinity,
    });
    for await (const line of lines) {
      const marker = QUEST_LOG_MARKERS.find((m) => line.includes(m));
      if (!marker) continue;
      const c = counts.get(marker)!;
      c.total++;
      if (parseLine(line) !== null) {
        c.parsed++;
        continue;
      }
      const text = PREFIX.exec(line)?.[1] ?? line;
      if (
        /^[#$%@&]/.test(text) ||
        (SYSTEM_MARKERS.has(marker) && !text.startsWith(": "))
      ) {
        c.chatLike++;
        continue;
      }
      c.failed++;
      if (c.shapes.length < 3) c.shapes.push(mask(text, marker));
    }

    let failed = 0;
    for (const [marker, c] of counts) {
      failed += c.failed;
      console.log(
        `[real-log] ${marker}: total=${c.total} parsed=${c.parsed} chatLike=${c.chatLike} failed=${c.failed}`,
      );
      for (const s of c.shapes) console.log(`[real-log]   shape: ${s}`);
    }
    expect(failed).toBe(0);
  }, 120_000);
});
