// Loader for the quest-tracker line fixtures (specs/quest-tracker/fixtures/lines/*.txt).
// Fixtures hold invented names and ids only; their shapes were measured on a real log.
// Read notes/quest-tracker/SOURCES.md before updating.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const LINES_DIR = join(__dirname, "..", "fixtures", "lines");

/** Lines of `fixtures/lines/<name>.txt`, without blank lines and `##` comments. */
export function readLineFixture(name: string): string[] {
  return readFileSync(join(LINES_DIR, `${name}.txt`), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "" && !l.startsWith("##"));
}
