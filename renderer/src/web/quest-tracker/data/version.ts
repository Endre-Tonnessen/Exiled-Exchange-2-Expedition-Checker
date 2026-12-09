// Game-version comparison for data files ("4.5.5d" > "4.5.5c" > "4.5.5" > "4.5.3").
// Origin: DECISIONS.md Phase 2, decision 12 (own code, no external source).
// Read notes/quest-tracker/SOURCES.md before updating.

/** Split on dots and between digits and letters: "4.5.5d" -> [4, 5, 5, "d"]. */
function parts(v: string): (number | string)[] {
  return (v.match(/\d+|[A-Za-z]+/g) ?? []).map((p) => (/^\d/.test(p) ? Number(p) : p));
}

/**
 * Numbers compare numerically, letters lexically, and a missing part sorts
 * first (so a bare "4.5.5" is below "4.5.5c"). A number sorts below a letter.
 */
export function compareVersions(a: string, b: string): number {
  const pa = parts(a);
  const pb = parts(b);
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
