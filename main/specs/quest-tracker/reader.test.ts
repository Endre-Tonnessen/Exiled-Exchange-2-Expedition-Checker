// Tests for QuestLogReader against temp files. Origin: written for this fork; marker
// lines are hand-written in the shape of the game's log, with invented names.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { QuestLogReader } from "../../src/quest-tracker/QuestLogReader";
import { isQuestLogMarker, type QuestLogStatus } from "../../../ipc/quest-log";

describe("isQuestLogMarker speaker lines", () => {
  const prefix = "2026/01/02 03:04:05 1 abcdef12 [INFO Client 1234]";
  it("forwards a stand-in speaker line, not chat or other speakers", () => {
    expect(isQuestLogMarker(`${prefix} Hinekora: The cycle ...`)).toBe(true);
    expect(isQuestLogMarker(`${prefix} Ignagduk, the Bog Witch: Hello`)).toBe(true);
    expect(isQuestLogMarker(`${prefix} #Hinekora: hi`)).toBe(false);
    expect(isQuestLogMarker(`${prefix} Some Merchant: Hello`)).toBe(false);
  });
});

const m = (n: number, who = "Testa") =>
  `2026/01/02 03:04:05 ${100000 + n} abcdef12 [INFO Client 1234] : ${who} is now level ${n}`;
const noise = (n: number) =>
  `2026/01/02 03:04:05 ${200000 + n} abcdef12 [DEBUG Client 1234] Tile hash: ${n}`;

let dir: string;
let file: string;
let live: Array<{ generation: number; from: number; lines: string[] }>;
let resets: Array<{ generation: number; status: QuestLogStatus }>;
let reader: QuestLogReader;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "qt-reader-"));
  file = path.join(dir, "Client.txt");
  live = [];
  resets = [];
  reader = new QuestLogReader({
    chunkSize: 16,
    onLive: (generation, from, lines) => live.push({ generation, from, lines }),
    onReset: (generation, status) => resets.push({ generation, status }),
  });
});

afterEach(async () => {
  await reader.close();
  await fs.rm(dir, { recursive: true, force: true });
});

describe("QuestLogReader", () => {
  it("replays only marker lines, then reports following", async () => {
    await fs.writeFile(
      file,
      [m(1), noise(1), m(2, "Ölvir"), noise(2)].join("\r\n") + "\r\n",
    );
    await reader.open(file);
    expect(reader.status).toBe("following");
    expect(reader.snapshot().lines).toEqual([m(1), m(2, "Ölvir")]);
    expect(live).toEqual([]);
    expect(resets.at(-1)).toEqual({
      generation: reader.snapshot().generation,
      status: "following",
    });
  });

  it("follows appended lines with increasing from", async () => {
    await fs.writeFile(file, m(1) + "\n");
    await reader.open(file);
    const gen = reader.snapshot().generation;
    await fs.appendFile(file, [m(2), m(3), noise(3)].join("\n") + "\n");
    await reader.poll();
    expect(live).toEqual([{ generation: gen, from: 1, lines: [m(2), m(3)] }]);
    await fs.appendFile(file, m(4, "Brannoch") + "\n");
    await reader.poll();
    expect(live[1]).toEqual({
      generation: gen,
      from: 3,
      lines: [m(4, "Brannoch")],
    });
  });

  it("holds a partial last line until its newline", async () => {
    await fs.writeFile(file, m(1) + "\n");
    await reader.open(file);
    const full = m(2);
    await fs.appendFile(file, full.slice(0, 40));
    await reader.poll();
    expect(live).toEqual([]);
    await fs.appendFile(file, full.slice(40) + "\n");
    await reader.poll();
    expect(live.map((l) => l.lines)).toEqual([[full]]);
  });

  it("full replay when the file shrinks", async () => {
    await fs.writeFile(file, [m(1), m(2), m(3)].join("\n") + "\n");
    await reader.open(file);
    const gen = reader.snapshot().generation;
    await fs.writeFile(file, m(9) + "\n");
    await reader.poll();
    const snap = reader.snapshot();
    expect(snap.generation).toBe(gen + 1);
    expect(snap.lines).toEqual([m(9)]);
    expect(resets.at(-1)).toEqual({ generation: gen + 1, status: "following" });
    expect(live).toEqual([]);
  });

  it("full replay when the file is replaced by a longer one", async () => {
    await fs.writeFile(file, m(1) + "\n" + m(2) + "\n");
    await reader.open(file);
    const gen = reader.snapshot().generation;
    // Same first-line length, different bytes, and longer overall.
    await fs.writeFile(file, m(7) + "\n" + m(8) + "\n" + m(9) + "\n");
    await reader.poll();
    const snap = reader.snapshot();
    expect(snap.generation).toBe(gen + 1);
    expect(snap.lines).toEqual([m(7), m(8), m(9)]);
    expect(live).toEqual([]);
  });

  it("concurrent polls neither duplicate nor reorder", async () => {
    await fs.writeFile(file, m(1) + "\n");
    await reader.open(file);
    await fs.appendFile(file, [m(2), m(3), m(4)].join("\n") + "\n");
    await Promise.all([reader.poll(), reader.poll(), reader.poll()]);
    expect(reader.snapshot().lines).toEqual([m(1), m(2), m(3), m(4)]);
    expect(live.flatMap((l) => l.lines)).toEqual([m(2), m(3), m(4)]);
  });

  it("missing file gives no-file; close gives off with an empty snapshot", async () => {
    await reader.open(path.join(dir, "absent.txt"));
    expect(reader.status).toBe("no-file");
    await fs.writeFile(file, m(1) + "\n");
    await reader.open(file);
    expect(reader.snapshot().lines).toEqual([m(1)]);
    await reader.close();
    expect(reader.status).toBe("off");
    expect(reader.snapshot().lines).toEqual([]);
    expect(resets.at(-1)?.status).toBe("off");
  });
});
