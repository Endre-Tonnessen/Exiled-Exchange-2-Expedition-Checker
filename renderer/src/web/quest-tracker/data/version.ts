// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Game-version comparison for data files ("4.5.5d" > "4.5.5c" > "4.5.5" > "4.5.3").
// Origin: DECISIONS.md Phase 2, decision 12 (own code, no external source).
// Read notes/quest-tracker/SOURCES.md before updating.

/** Split on dots and between digits and letters: "4.5.5d" -> [4, 5, 5, "d"]. */
function parts(v: string): (number | string)[] {
  return (v.match(/\d+|[A-Za-z]+/g) ?? []).map((p) => (/^\d/.test(p) ? Number(p) : p));
}

/**
 * Era rank. The game log's client version ran 4.x tags during early access
 * (measured), then restarted at 1.0.0 for release. A major >= 4 is therefore
 * the early-access era and sorts below any lower major, the release era.
 */
function era(p: (number | string)[]): number {
  return typeof p[0] === "number" && p[0] >= 4 ? 0 : 1;
}

/** True for an early-access (pre-1.0, 4.x) client version, by the era rule above. */
export function isEarlyAccess(v: string): boolean {
  return era(parts(v)) === 0;
}

/**
 * Release era above early-access era; within an era, numbers compare
 * numerically, letters lexically, and a missing part sorts first (so a bare
 * "4.5.5" is below "4.5.5c"). A number sorts below a letter.
 */
export function compareVersions(a: string, b: string): number {
  const pa = parts(a);
  const pb = parts(b);
  const ea = era(pa);
  const eb = era(pb);
  if (ea !== eb) return ea < eb ? -1 : 1;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i];
    const y = pb[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    if (typeof x === "number" && typeof y === "number") return x < y ? -1 : 1;
    if (typeof x === "number") return -1;
    if (typeof y === "number") return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}
