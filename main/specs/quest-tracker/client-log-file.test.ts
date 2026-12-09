// Tests for clientLogFile: the settings path may be the file, `logs`, or the install folder.
// Origin: written for this fork; paths are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { clientLogFile } from "../../src/quest-tracker/client-log-file";

let dir: string;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "qt-path-"));
});
afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe("clientLogFile", () => {
  it("returns a file path as typed", async () => {
    const file = path.join(dir, "Client.txt");
    await fs.writeFile(file, "x");
    expect(await clientLogFile(file)).toBe(file);
  });

  it("returns a missing path as typed, so the reader reports no file", async () => {
    const missing = path.join(dir, "Games", "logs", "Client.txt");
    expect(await clientLogFile(missing)).toBe(missing);
  });

  it("appends Client.txt to the logs folder", async () => {
    const logs = path.join(dir, "logs");
    await fs.mkdir(logs);
    await fs.writeFile(path.join(logs, "Client.txt"), "x");
    expect(await clientLogFile(logs)).toBe(path.join(logs, "Client.txt"));
  });

  it("finds logs/Client.txt from the install folder", async () => {
    const logs = path.join(dir, "logs");
    await fs.mkdir(logs);
    await fs.writeFile(path.join(logs, "Client.txt"), "x");
    expect(await clientLogFile(dir)).toBe(path.join(logs, "Client.txt"));
  });

  it("accepts a trailing separator", async () => {
    await fs.writeFile(path.join(dir, "Client.txt"), "x");
    expect(await clientLogFile(dir + path.sep)).toBe(path.join(dir, "Client.txt"));
  });
});
