// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Per-version drift counters: what the data doesn't know about yet (DESIGN §13).
// Origin: own code. The campaign-looking regex is the one allowed heuristic.
// Read notes/quest-tracker/SOURCES.md before updating.

import { compareVersions } from "../data/version";

export interface DriftCounts {
  unknownCodes: Record<string, number>;
  unmatchedTexts: Record<string, number>;
  unattributedPoints: number;
  parserFailures: number;
}

export type Drift = Record<string, DriftCounts>;

/** `G1_3`, `C_G1_3`, `P1_2`: codes that look like campaign areas. */
export function isCampaignLike(code: string): boolean {
  return /^(C_)?[GP]\d+_/.test(code);
}

export class DriftTracker {
  private byVersion = new Map<string, DriftCounts>();

  clear(): void {
    this.byVersion = new Map();
  }

  private at(version: string | null): DriftCounts {
    const key = version ?? "unknown";
    let c = this.byVersion.get(key);
    if (!c) {
      c = {
        unknownCodes: {},
        unmatchedTexts: {},
        unattributedPoints: 0,
        parserFailures: 0,
      };
      this.byVersion.set(key, c);
    }
    return c;
  }

  unknownCode(version: string | null, code: string): void {
    if (!isCampaignLike(code)) return;
    const m = this.at(version).unknownCodes;
    m[code] = (m[code] ?? 0) + 1;
  }

  unmatchedText(version: string | null, text: string): void {
    const m = this.at(version).unmatchedTexts;
    m[text] = (m[text] ?? 0) + 1;
  }

  unattributed(version: string | null, points = 1): void {
    this.at(version).unattributedPoints += points;
  }

  parserFailure(version: string | null): void {
    this.at(version).parserFailures++;
  }

  /** Plain, key-sorted copy. */
  result(): Drift {
    const sorted = (r: Record<string, number>) =>
      Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    return Object.fromEntries(
      [...this.byVersion]
        .sort(([a], [b]) =>
          a === b ? 0 : a === "unknown" ? -1 : b === "unknown" ? 1 : compareVersions(a, b),
        )
        .map(([v, c]) => [
          v,
          {
            ...c,
            unknownCodes: sorted(c.unknownCodes),
            unmatchedTexts: sorted(c.unmatchedTexts),
          },
        ]),
    );
  }
}
