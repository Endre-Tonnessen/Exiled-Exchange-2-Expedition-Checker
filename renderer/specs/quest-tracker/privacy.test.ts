// Tripwire tests: scanText rules, plus a scan of every committed quest-tracker file.
// Failure messages give file, line and rule only, never the matched text (CI logs are public).
// Read notes/quest-tracker/SOURCES.md before updating.
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { scanText, QUEST_TRACKER_PATHS } from "./support/privacy-scan";

const RENDERER = resolve(__dirname, "..", "..");
const PRIVATE_NAMES = resolve(RENDERER, "..", "own", "private-names.txt");
const PREFIX = "2026/01/02 03:04:05 111111111 a1b2c3d4 [INFO Client 4242] ";

function* walk(p: string): Generator<string> {
  if (!existsSync(p)) return;
  if (statSync(p).isFile()) {
    yield p;
    return;
  }
  for (const e of readdirSync(p, { withFileTypes: true })) {
    if (e.name === "node_modules") continue;
    yield* walk(join(p, e.name));
  }
}

function findingsFor(files: Iterable<string>, names: readonly string[]): string[] {
  const out: string[] = [];
  for (const f of files) {
    for (const hit of scanText(readFileSync(f, "utf8"), names)) {
      out.push(`${relative(RENDERER, f)}:${hit.line} ${hit.rule}`);
    }
  }
  return out;
}

describe("scanText", () => {
  it("flags user paths, not the placeholder", () => {
    const bad = "C:" + "\\Users\\" + "bob" + "\\file";
    const bad2 = "d:" + "/Users/" + "bob";
    expect(scanText(bad, [])).toEqual([{ line: 1, rule: "user-path" }]);
    expect(scanText(bad2, [])).toEqual([{ line: 1, rule: "user-path" }]);
    expect(scanText("C:" + "\\Users\\" + "<name>\\file", [])).toEqual([]);
  });

  it("flags IPv4 addresses except loopback and any", () => {
    const bad = "host " + ["10", "1", "2", "3"].join(".");
    expect(scanText("ok\n" + bad, [])).toEqual([{ line: 2, rule: "ipv4" }]);
    expect(scanText(["127", "0", "0", "1"].join("."), [])).toEqual([]);
    expect(scanText(["0", "0", "0", "0"].join("."), [])).toEqual([]);
  });

  it("flags chat-shaped log lines without the fake marker", () => {
    expect(scanText(PREFIX + "#" + "Someone: hello", [])).toEqual([
      { line: 1, rule: "chat" },
    ]);
    expect(scanText(PREFIX + "@" + "From Someone: hello", [])).toEqual([
      { line: 1, rule: "chat" },
    ]);
    expect(scanText(PREFIX + "#Someone: [fake] hello", [])).toEqual([]);
    expect(scanText(PREFIX + "#Brannoch: hello", [])).toEqual([]);
    expect(scanText(PREFIX + ": Testa has joined the area.", [])).toEqual([]);
  });

  it("flags private names as whole words, case-insensitively", () => {
    const name = "Zed" + "ex";
    expect(scanText("hi " + name.toUpperCase() + "!", [name])).toEqual([
      { line: 1, rule: "private-name" },
    ]);
    expect(scanText("hi " + name + "x", [name])).toEqual([]);
    expect(scanText("anything", [])).toEqual([]);
  });

  it("never puts matched text in a finding", () => {
    const hit = scanText("C:" + "\\Users\\" + "bob", [])[0];
    expect(Object.keys(hit).sort()).toEqual(["line", "rule"]);
  });
});

describe("committed quest-tracker files", () => {
  it("are clean (user paths, IPs, chat lines)", () => {
    const files = QUEST_TRACKER_PATHS.flatMap((p) => [...walk(resolve(RENDERER, p))]);
    expect(files.length).toBeGreaterThan(0);
    expect(findingsFor(files, [])).toEqual([]);
  });

  const hasNames = existsSync(PRIVATE_NAMES);
  it.runIf(hasNames)("contain no private names", () => {
    const names = readFileSync(PRIVATE_NAMES, "utf8")
      .split(/\r?\n/)
      .map((n) => n.trim())
      .filter(Boolean);
    const files = QUEST_TRACKER_PATHS.flatMap((p) => [...walk(resolve(RENDERER, p))]);
    expect(findingsFor(files, names)).toEqual([]);
  });
  it.skipIf(hasNames)("private names: skipped, ../own/private-names.txt is absent", () => {});
});
