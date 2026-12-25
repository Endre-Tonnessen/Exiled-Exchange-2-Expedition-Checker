// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Reads the game's Client.txt for the quest tracker: a chunked, event-loop-friendly
// replay of the whole file (keeping only marker lines), then following appended bytes.
// Origin: written for this fork. The idea of fingerprinting the file's first bytes plus
// an offset to detect rotation is from ExilePact2's tailer (MIT); no code copied.
// Unlike upstream's GameLogWatcher it carries partial lines and handles shrink/replace.
// Deliberately free of `electron` imports so it runs under plain-Node tests.
// Read notes/quest-tracker/SOURCES.md before updating.

import { promises as fs } from "fs";
import { LineSplitter } from "./line-splitter";
import { isQuestLogMarker, QuestLogStatus } from "../../../ipc/quest-log";

const FINGERPRINT_BYTES = 1024;

export interface QuestLogReaderOptions {
  onLive: (generation: number, from: number, lines: string[]) => void;
  onReset: (generation: number, status: QuestLogStatus) => void;
  chunkSize?: number;
  /** Called once per opened path on an unexpected I/O error. */
  log?: (message: string) => void;
}

export class QuestLogReader {
  private path: string | null = null;
  private offset = 0;
  private prefix: Buffer = Buffer.alloc(0);
  private splitter = new LineSplitter();
  private cache: string[] = [];
  private generation = 0;
  private _status: QuestLogStatus = "off";
  private needFull = true;
  private errorLogged = false;

  private running: Promise<void> | null = null;
  private pending = false;
  // Bumped by open()/close() so a cycle in flight notices it is stale.
  private epoch = 0;

  private readonly chunkSize: number;

  constructor(private opts: QuestLogReaderOptions) {
    // 256 KiB, not the plan's 1 MiB: on the real 165 MB log, 1 MiB chunks held
    // the event loop up to 41 ms (five runs, 16–41), too near the 50 ms bar the
    // price check is protected by; 256 KiB measured 12 ms max at no visible cost
    // in replay time (~0.8 s either way).
    this.chunkSize = opts.chunkSize ?? 256 * 1024;
  }

  get status(): QuestLogStatus {
    return this._status;
  }

  snapshot() {
    return {
      generation: this.generation,
      status: this._status,
      lines: this.cache.slice(),
    };
  }

  async open(path: string): Promise<void> {
    this.epoch++;
    this.path = path;
    this.needFull = true;
    this.errorLogged = false;
    await this.schedule();
  }

  async poll(): Promise<void> {
    await this.schedule();
  }

  async close(): Promise<void> {
    this.epoch++;
    this.path = null;
    if (this.running) await this.running;
    this.clear();
    this.generation++;
    this._status = "off";
    this.opts.onReset(this.generation, "off");
  }

  // One cycle at a time; a request during a cycle sets `pending`, and exactly one more
  // cycle runs afterwards. Every caller's promise resolves when the chain is idle.
  private async schedule(): Promise<void> {
    if (this.running) {
      this.pending = true;
      await this.running;
      return;
    }
    const chain = (async () => {
      try {
        do {
          this.pending = false;
          await this.cycle();
        } while (this.pending);
      } finally {
        this.running = null;
      }
    })();
    this.running = chain;
    await chain;
  }

  private clear() {
    this.cache = [];
    this.offset = 0;
    this.prefix = Buffer.alloc(0);
    this.splitter = new LineSplitter();
  }

  private async cycle(): Promise<void> {
    const path = this.path;
    if (path === null) return;
    const epoch = this.epoch;
    let handle: fs.FileHandle | null = null;
    try {
      handle = await fs.open(path, "r");
      const size = (await handle.stat()).size;
      const head = Buffer.alloc(Math.min(size, FINGERPRINT_BYTES));
      if (head.length) await readFully(handle, head, 0);

      const full =
        this.needFull ||
        size < this.offset ||
        head.length < this.prefix.length ||
        !head.subarray(0, this.prefix.length).equals(this.prefix);
      if (epoch !== this.epoch) return;

      if (full) {
        await this.replay(handle, head, epoch);
      } else {
        // Extends the prefix while the file is still shorter than 1 KiB.
        this.prefix = head;
        await this.append(handle, epoch);
      }
    } catch (e) {
      if (epoch !== this.epoch) return;
      const code = (e as NodeJS.ErrnoException).code;
      const status: QuestLogStatus = code === "ENOENT" ? "no-file" : "error";
      if (status === "error" && !this.errorLogged) {
        this.errorLogged = true;
        this.opts.log?.(
          `error [QuestLogReader] read failed: ${code ?? (e as Error).message}`,
        );
      }
      // Report a change once; start over with a full replay when the file is back.
      if (this._status !== status) {
        this.needFull = true;
        this.clear();
        this.generation++;
        this._status = status;
        this.opts.onReset(this.generation, status);
      }
    } finally {
      await handle?.close().catch(() => {});
    }
  }

  private async replay(handle: fs.FileHandle, head: Buffer, epoch: number) {
    this.clear();
    this.needFull = false;
    this.errorLogged = false;
    this.generation++;
    this._status = "replaying";
    this.prefix = head;
    const buf = Buffer.allocUnsafe(this.chunkSize);
    for (;;) {
      const n = await readChunk(handle, buf, this.offset);
      if (epoch !== this.epoch) return;
      if (n === 0) break;
      this.offset += n;
      for (const line of this.splitter.push(buf.subarray(0, n))) {
        if (isQuestLogMarker(line)) this.cache.push(line);
      }
      // Let the rest of the main process (price check, overlay) run between chunks.
      await new Promise((resolve) => setImmediate(resolve));
      if (epoch !== this.epoch) return;
    }
    this._status = "following";
    this.opts.onReset(this.generation, "following");
  }

  private async append(handle: fs.FileHandle, epoch: number) {
    const buf = Buffer.allocUnsafe(this.chunkSize);
    const from = this.cache.length;
    for (;;) {
      const n = await readChunk(handle, buf, this.offset);
      if (epoch !== this.epoch) return;
      if (n === 0) break;
      this.offset += n;
      for (const line of this.splitter.push(buf.subarray(0, n))) {
        if (isQuestLogMarker(line)) this.cache.push(line);
      }
    }
    this._status = "following";
    if (this.cache.length > from) {
      this.opts.onLive(this.generation, from, this.cache.slice(from));
    }
  }
}

async function readChunk(
  handle: fs.FileHandle,
  buf: Buffer,
  position: number,
): Promise<number> {
  return (await handle.read(buf, 0, buf.length, position)).bytesRead;
}

async function readFully(handle: fs.FileHandle, buf: Buffer, position: number) {
  let done = 0;
  while (done < buf.length) {
    const { bytesRead } = await handle.read(
      buf,
      done,
      buf.length - done,
      position + done,
    );
    if (bytesRead === 0) break;
    done += bytesRead;
  }
}
