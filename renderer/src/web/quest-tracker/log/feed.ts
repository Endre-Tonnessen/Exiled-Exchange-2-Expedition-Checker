// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Client side of the quest tracker's log stream: turns snapshot / live / reset messages
// into "replay", "live lines" and "status" calls without duplicating or losing lines when
// messages race. Origin: written for this fork (DECISIONS.md Phase 1, decision 2).
// Read notes/quest-tracker/SOURCES.md before updating.

import type { QuestLogMessage, QuestLogStatus } from "@ipc/quest-log";

export interface QuestLogFeedHandlers {
  /** Full history; the consumer resets its engine first. */
  onReplay: (lines: string[]) => void;
  onLive: (lines: string[]) => void;
  onStatus: (s: QuestLogStatus) => void;
  requestResync: () => void;
}

export class QuestLogFeed {
  private generation: number | null = null;
  private next = 0;
  // A snapshot answered while main was still replaying holds only part of the
  // history, and the reset that ends that replay keeps the same generation, so
  // the generation check alone would never ask again (found in review).
  private partial = false;

  constructor(
    private clientId: string,
    private h: QuestLogFeedHandlers,
  ) {}

  start(): void {
    this.h.requestResync();
  }

  handle(msg: QuestLogMessage): void {
    switch (msg.kind) {
      case "snapshot":
        if (msg.clientId !== this.clientId) return;
        this.generation = msg.generation;
        this.next = msg.lines.length;
        this.partial = msg.status === "replaying";
        this.h.onReplay(msg.lines);
        this.h.onStatus(msg.status);
        return;
      case "live": {
        // Before the first snapshot: it will hold these lines.
        if (this.generation === null) return;
        if (msg.generation !== this.generation || msg.from > this.next) {
          this.h.requestResync();
          return;
        }
        const fresh = msg.lines.slice(this.next - msg.from);
        if (fresh.length === 0) return;
        this.next += fresh.length;
        this.h.onLive(fresh);
        return;
      }
      case "reset":
        if (msg.generation !== this.generation || this.partial) {
          this.h.requestResync();
        }
        this.h.onStatus(msg.status);
    }
  }
}
