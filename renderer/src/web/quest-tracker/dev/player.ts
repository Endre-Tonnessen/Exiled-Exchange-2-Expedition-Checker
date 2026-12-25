// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Step-through player over a scenario's log lines, for the widget's dev mode.
// Origin: written for this fork. Positions count lines that parse to an event; noise and
// chat lines travel with the next event line. Pure: no timers, no engine.
// Read notes/quest-tracker/SOURCES.md before updating.

import { parseLine } from "../log/parse-line";
import type { QuestLogEvent } from "../log/events";

export class ScenarioPlayer {
  private readonly events: QuestLogEvent[] = [];
  /** ends[i] = number of lines up to and including the (i+1)-th event line. */
  private readonly ends: number[] = [];
  private position = 0;

  constructor(
    private readonly lines: string[],
    speakers: ReadonlySet<string>,
  ) {
    lines.forEach((line, i) => {
      const ev = parseLine(line, speakers);
      if (ev) {
        this.events.push(ev);
        this.ends.push(i + 1);
      }
    });
  }

  get total(): number {
    return this.events.length;
  }

  get pos(): number {
    return this.position;
  }

  step(): void {
    if (this.position < this.total) this.position++;
  }

  back(): void {
    if (this.position > 0) this.position--;
  }

  toEnd(): void {
    this.position = this.total;
  }

  reset(): void {
    this.position = 0;
  }

  /** Every line up to and including the pos-th event line; at 0, the lines before the first event. */
  visibleLines(): string[] {
    if (this.total === 0) return this.lines.slice();
    if (this.position === this.total) return this.lines.slice();
    const n = this.position === 0 ? this.ends[0] - 1 : this.ends[this.position - 1];
    return this.lines.slice(0, n);
  }

  /** Last n events up to pos, oldest first. */
  recentEvents(n: number): QuestLogEvent[] {
    return this.events.slice(Math.max(0, this.position - n), this.position);
  }
}
