// Tests for QuestLogService against a fake ServerEvents and temp files.
// Origin: written for this fork; log lines are hand-written with invented names.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { QuestLogService } from "../../src/quest-tracker/QuestLogService";
import type { QuestLogMessage } from "../../../ipc/quest-log";

const m = (n: number) =>
  `2025/01/01 10:00:${String(n).padStart(2, "0")} 1 abc [INFO Client 1] : Testa has received ${n} gold`;

let dir: string;
beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "qt-svc-"));
});
afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

function setup() {
  const sent: QuestLogMessage[] = [];
  const handlers = new Map<string, (p: any) => void>();
  const server: any = {
    sendEventTo: (
      _t: string,
      ev: { name: string; payload: QuestLogMessage },
    ) => {
      if (ev.name === "MAIN->CLIENT::quest-log") sent.push(ev.payload);
    },
    onEventAnyClient: (name: string, cb: (p: any) => void) => {
      handlers.set(name, cb);
    },
  };
  const watches: { path: string; onChange: () => void; stopped: boolean }[] =
    [];
  const logs: string[] = [];
  const svc = new QuestLogService(
    server,
    { write: (s) => logs.push(s) },
    {
      resolvePath: async (p) => p,
      watch: (p, onChange) => {
        const w = { path: p, onChange, stopped: false };
        watches.push(w);
        return () => {
          w.stopped = true;
        };
      },
    },
  );
  const resync = (clientId = "c1") =>
    handlers.get("CLIENT->MAIN::quest-log-resync")!({ clientId });
  return { svc, sent, watches, resync };
}

describe("QuestLogService", () => {
  it("disabled: resync answers off with no lines", async () => {
    const t = setup();
    await t.svc.restart("", false);
    t.resync();
    expect(t.sent).toEqual([
      {
        kind: "snapshot",
        clientId: "c1",
        generation: 0,
        status: "off",
        lines: [],
      },
    ]);
  });

  it("enable replays and broadcasts reset, resync returns the cache tagged with clientId", async () => {
    const file = path.join(dir, "Client.txt");
    await fs.writeFile(file, [m(1), "noise", m(2)].join("\n") + "\n");
    const t = setup();
    await t.svc.restart(file, true);
    expect(t.sent.some((x) => x.kind === "reset")).toBe(true);
    t.sent.length = 0;
    t.resync("abc");
    expect(t.sent).toHaveLength(1);
    const s = t.sent[0] as Extract<QuestLogMessage, { kind: "snapshot" }>;
    expect(s.kind).toBe("snapshot");
    expect(s.clientId).toBe("abc");
    expect(s.status).toBe("following");
    expect(s.lines).toEqual([m(1), m(2)]);
  });

  it("onChange then poll broadcasts a live batch", async () => {
    const file = path.join(dir, "Client.txt");
    await fs.writeFile(file, m(1) + "\n");
    const t = setup();
    await t.svc.restart(file, true);
    t.sent.length = 0;
    await fs.appendFile(file, m(2) + "\n");
    t.watches[0].onChange();
    // poll() is async file I/O: wait until the batch shows up (bounded)
    for (let i = 0; i < 200 && !t.sent.some((x) => x.kind === "live"); i++) {
      await new Promise((r) => setImmediate(r));
    }
    const live = t.sent.find((x) => x.kind === "live") as Extract<
      QuestLogMessage,
      { kind: "live" }
    >;
    expect(live.from).toBe(1);
    expect(live.lines).toEqual([m(2)]);
  });

  it("same config twice does not replay again", async () => {
    const file = path.join(dir, "Client.txt");
    await fs.writeFile(file, m(1) + "\n");
    const t = setup();
    await t.svc.restart(file, true);
    const n = t.sent.length;
    await t.svc.restart(file, true);
    expect(t.sent).toHaveLength(n);
    expect(t.watches).toHaveLength(1);
  });

  it("changing the path replays the new file", async () => {
    const a = path.join(dir, "a.txt");
    const b = path.join(dir, "b.txt");
    await fs.writeFile(a, m(1) + "\n");
    await fs.writeFile(b, m(7) + "\n");
    const t = setup();
    await t.svc.restart(a, true);
    await t.svc.restart(b, true);
    expect(t.watches[0].stopped).toBe(true);
    t.sent.length = 0;
    t.resync();
    expect((t.sent[0] as any).lines).toEqual([m(7)]);
  });

  it("disabling after enabling returns to off", async () => {
    const file = path.join(dir, "Client.txt");
    await fs.writeFile(file, m(1) + "\n");
    const t = setup();
    await t.svc.restart(file, true);
    await t.svc.restart(file, false);
    expect(t.watches[0].stopped).toBe(true);
    t.sent.length = 0;
    t.resync();
    expect((t.sent[0] as any).status).toBe("off");
    expect((t.sent[0] as any).lines).toEqual([]);
  });
});
