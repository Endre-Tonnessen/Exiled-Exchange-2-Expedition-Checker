// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Glue between the quest tracker's log reader and the IPC: turns reader callbacks into
// broadcasts, answers resync requests, and restarts on host-config changes.
// Origin: written for this fork. Deliberately free of `electron` imports (log-path is
// loaded lazily) so it runs under plain-Node tests.
// Read notes/quest-tracker/SOURCES.md before updating.

import { watchFile, unwatchFile } from "fs";
import { QuestLogReader } from "./QuestLogReader";
import type { ServerEvents } from "../server";
import type { QuestLogMessage } from "../../../ipc/quest-log";

export interface QuestLogServiceDeps {
  resolvePath?: (clientLog: string) => Promise<string | null>;
  // onChange returns the poll's promise so a test can await it instead of
  // spinning a bounded number of ticks (that version failed under the full
  // suite's load, where file I/O took longer than 200 setImmediate turns).
  watch?: (path: string, onChange: () => Promise<void>) => () => void;
}

const defaultResolve = async (clientLog: string) => {
  const { resolveQuestLogPath } = await import("./log-path");
  return await resolveQuestLogPath(clientLog);
};

const defaultWatch = (path: string, onChange: () => Promise<void>) => {
  const listener = () => {
    void onChange();
  };
  watchFile(path, { interval: 500 }, listener);
  return () => {
    unwatchFile(path, listener);
  };
};

export class QuestLogService {
  private reader: QuestLogReader;
  private resolvePath: (clientLog: string) => Promise<string | null>;
  private watch: (path: string, onChange: () => Promise<void>) => () => void;
  private unwatch: (() => void) | null = null;
  private key = "off";
  private chain: Promise<void> = Promise.resolve();

  constructor(
    private server: ServerEvents,
    private logger: { write: (msg: string) => void },
    deps: QuestLogServiceDeps = {},
  ) {
    this.resolvePath = deps.resolvePath ?? defaultResolve;
    this.watch = deps.watch ?? defaultWatch;
    this.reader = new QuestLogReader({
      onLive: (generation, from, lines) => {
        this.broadcast({ kind: "live", generation, from, lines });
      },
      onReset: (generation, status) => {
        this.broadcast({ kind: "reset", generation, status });
      },
      log: (m) => {
        this.logger.write(m);
      },
    });
    this.server.onEventAnyClient(
      "CLIENT->MAIN::quest-log-resync",
      ({ clientId }) => {
        this.broadcast({
          kind: "snapshot",
          clientId,
          ...this.reader.snapshot(),
        });
      },
    );
  }

  /** update-host-config arrives on every Save; only a real change replays. */
  async restart(clientLog: string, enabled: boolean): Promise<void> {
    const key = enabled ? `on:${clientLog}` : "off";
    if (key !== this.key) {
      this.key = key;
      this.chain = this.chain
        .then(async () => {
          await this.apply(clientLog, enabled);
        })
        .catch((e) => {
          this.logger.write(`error [QuestLogService] ${(e as Error).message}`);
        });
    }
    await this.chain;
  }

  private async apply(clientLog: string, enabled: boolean) {
    this.unwatch?.();
    this.unwatch = null;
    if (!enabled) {
      await this.reader.close();
      return;
    }
    const path = await this.resolvePath(clientLog);
    if (path === null) {
      this.logger.write("info [QuestLogService] No log file found");
      // An unopenable path gives status "no-file" and a reset.
      await this.reader.open("");
      return;
    }
    await this.reader.open(path);
    this.unwatch = this.watch(path, async () => {
      // The watchFile listener can't handle a rejection; a throwing onReset
      // inside the reader's own catch would otherwise reach main unhandled.
      try {
        await this.reader.poll();
      } catch (e) {
        this.logger.write(`error [QuestLogService] ${(e as Error).message}`);
      }
    });
  }

  private broadcast(payload: QuestLogMessage) {
    this.server.sendEventTo("broadcast", {
      name: "MAIN->CLIENT::quest-log",
      payload,
    });
  }
}
