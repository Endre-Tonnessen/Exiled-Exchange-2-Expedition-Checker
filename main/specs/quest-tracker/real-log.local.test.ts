// Local-only measurement of QuestLogReader on the owner's real Client.txt: replay time
// and event-loop delay. Prints COUNTS ONLY, never a log line. Skipped when the file is
// absent (CI, fresh clones). Origin: written for this fork.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect } from "vitest";
import { existsSync, statSync, createReadStream } from "fs";
import path from "path";
import { monitorEventLoopDelay } from "perf_hooks";
import { QuestLogReader } from "../../src/quest-tracker/QuestLogReader";

const logPath =
  process.env.EE2_QT_LOG ?? path.join(__dirname, "../../../own/Logs/Client.txt");
const chunkSize = Number(process.env.EE2_QT_CHUNK) || undefined;

async function countLines(file: string): Promise<number> {
  let n = 0;
  for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>) {
    for (const b of chunk) if (b === 10) n++;
  }
  return n;
}

describe.runIf(existsSync(logPath))("real Client.txt replay", () => {
  it("replays without starving the event loop", async () => {
    const bytes = statSync(logPath).size;
    const lines = await countLines(logPath);
    const reader = new QuestLogReader({
      chunkSize,
      onLive: () => {},
      onReset: () => {},
    });
    const h = monitorEventLoopDelay({ resolution: 10 });
    h.enable();
    const t0 = performance.now();
    await reader.open(logPath);
    const ms = performance.now() - t0;
    h.disable();
    const kept = reader.snapshot().lines.length;
    await reader.close();
    const maxMs = h.max / 1e6;
    const p99Ms = h.percentile(99) / 1e6;
    console.log(
      `[real-log] bytes=${bytes} lines=${lines} markerLines=${kept} ` +
        `replayMs=${ms.toFixed(0)} loopMaxMs=${maxMs.toFixed(1)} loopP99Ms=${p99Ms.toFixed(1)} ` +
        `chunk=${chunkSize ?? "default"}`,
    );
    expect(maxMs).toBeLessThan(50);
  });
});
