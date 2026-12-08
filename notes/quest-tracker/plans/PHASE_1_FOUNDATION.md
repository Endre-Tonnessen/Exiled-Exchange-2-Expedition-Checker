# Quest tracker, Phase 1 (foundation): implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `Client.txt` into a tested stream of typed quest-tracker events: a main-side
reader (replay + follow) feeding the renderer over IPC, a pure parser, a scenario builder
that writes fake logs, and a privacy tripwire. No engine, no widget yet.

**Architecture:** DESIGN §5 architecture B. `main/src/quest-tracker/` reads the log,
keeps only marker lines in an in-memory cache, and broadcasts appended lines. A client
asks for the whole cache with its own `clientId`. The shared marker list and message
types live in a new file `ipc/quest-log.ts`. The renderer gets a pure parser and a pure
feed that merges snapshot and live batches. Both are plain TS, so Vitest covers them.

**Tech stack:** TypeScript, Node `fs/promises` + `string_decoder`, Vitest (both
packages). No new dependencies.

**Spec:** [`notes/quest-tracker/DESIGN.md`](../DESIGN.md) (§5.1, §5.2, §9, §11, §12.1);
line shapes in [`PRIOR_ART_TECHNICAL.md`](../PRIOR_ART_TECHNICAL.md) §1.

**Branch:** `feat/quest-tracker-foundation` off `feat/0.16.3-tonna.1`, PR'd into it.

## Global constraints

- No personal data in any commit: no real log line, character/account/guild names,
  `C:\Users\<name>` paths, IPs. Invented names only (`Testa`, `Brannoch`, `Ölvir`,
  `Mira Vale`).
- **The real log (`own/Logs/Client.txt`) is local only.** Stream it; print counts and
  masked shapes (letters → `x`, digits → `9`) only; never quote a line, in output,
  commits or docs.
- No new dependencies. Vitest only. No render tests. No OCR, no pixels, no timers.
- Commands: `npx --no -- <tool>`; one-shot tests are `npx --no -- vitest run <path>`.
- Upstream files get small additive hooks only, each in `LOCAL_DIVERGENCE.md`.
- Every new quest-tracker source, fixture and data file starts with a header comment:
  what it is, where it came from, and
  `Read notes/quest-tracker/SOURCES.md before updating.` (Fixture `.txt` files use
  `##` comment lines, which the fixture loader skips.)
- Commits: author is the owner only. **No `Co-Authored-By` trailer, no agent
  attribution** (CLAUDE.md overrides the harness). Check the staged diff for
  personal data before each commit.
- Marker substrings (DESIGN §5.1), verbatim: `Generating level`, `has received`,
  `has lost`, `Skill Point`, `is now level`, `has joined the area`,
  `has left the area`, `Async connecting to`, `***** LOG FILE OPENING`,
  `User agent: PoE`. Speaker lines are **not** forwarded in Phase 1 (no speaker list
  exists until Phase 4; see Phase 2 outline).

## Decisions this plan makes (within DESIGN §14's latitude)

1. **Resync addressing.** `server.ts`'s `onEventAnyClient` passes no socket, so "reply
   to the requesting client only" can't be done without editing upstream's server.
   Instead the client sends a random `clientId`; main **broadcasts** the snapshot tagged
   with it; other clients ignore it. Same effect, no new divergence.
2. **Payload shape** replaces DESIGN's "batches flagged `replay: true` + `replay-done`":
   - a `snapshot` (the whole cache = replayed history) answers a resync;
   - a `live` batch carries `from`, the cache index of its first line;
   - a `reset` says "the cache was rebuilt, resync".
   Every message has a `generation` (bumped at each full replay). The feed drops
   overlap and resyncs on a gap, so ordering races can't duplicate or lose lines.
3. **No worker thread** to start: replay reads 1 MiB chunks and yields
   (`setImmediate`) between them. Task 4 measures event-loop delay on the real log; the
   bar is **max < 50 ms**. If it fails, try 256 KiB chunks; if that fails too, stop
   and report (worker thread is the fallback, not built here).
4. **Follow** polls with `fs.watchFile` at 500 ms (as upstream does at 450 ms).
   `fs.watch` is unreliable for a file another process appends to on Windows. The
   reader's `poll()` is public so tests drive it directly, with no timers.
5. **"Enabled"** (Phase 1) = a widget with `wmType === "quest-tracker"` exists in the
   config. It's always false until Phase 3 registers the widget, so the reader stays
   off in real use until then.
6. **The run-app skill comes in Phase 1** (DESIGN put it in Phase 4), because every
   later phase's manual check needs it.

## Review focus

Inputs the spec implies but doesn't spell out, most likely to bite first. Each has a
test in the task named.

1. A non-ASCII name (`Ölvir`) whose UTF-8 bytes are split across two reads must come
   out intact (Task 4, `line-splitter.test.ts`).
2. CRLF endings, including a `\r` that ends one chunk and a `\n` that starts the next,
   must give no stray `\r` and no empty lines (Task 4).
3. The log is replaced by a **different, longer** file between polls (size never
   shrank). The fingerprint must trigger a full replay, not append garbage (Task 4).
4. `watchFile` fires while a replay or another poll is still running. There must be no
   duplicated or reordered lines (Task 4, concurrent `poll()` test).
5. A renderer receives live lines before its snapshot, or after a reset. The feed must
   drop overlap and resync on gap or new generation (Task 5, `feed.test.ts`).

---

### Task 1: Event types, parser and line fixtures

**Files:**
- Create: `renderer/src/web/quest-tracker/log/events.ts`
- Create: `renderer/src/web/quest-tracker/log/parse-line.ts`
- Create: `renderer/specs/quest-tracker/fixtures/lines/{area,boundary,received,lost,points,level,party,version,npc,noise}.txt`
- Create: `renderer/specs/quest-tracker/support/fixtures.ts`
- Test: `renderer/specs/quest-tracker/parse-line.test.ts`

**Interfaces:**
- Produces (`events.ts`):
  ```ts
  export type PointsPool = "passive" | "weapon-set" | "other";
  export type QuestLogEvent = { at: string | null } & (
    | { kind: "area"; code: string; level: number; seed: number }
    | { kind: "boundary"; cause: "connect" | "launch" }
    | { kind: "received"; name: string; stat: string }
    | { kind: "lost"; name: string; stat: string }
    | { kind: "points"; pool: PointsPool; amount: number }
    | { kind: "level"; name: string; cls: string; level: number }
    | { kind: "party"; name: string; action: "joined" | "left" }
    | { kind: "version"; version: string }
    | { kind: "npc"; speaker: string; text: string }
  );
  ```
  `at` is the `YYYY/MM/DD hh:mm:ss` of the line, or `null` when the line has none.
- Produces (`parse-line.ts`):
  `parseLine(line: string, speakers?: ReadonlySet<string>): QuestLogEvent | null` and
  `stripMarkup(stat: string): string`.
- Produces (`support/fixtures.ts`): `readLineFixture(name: string): string[]`. It reads
  `fixtures/lines/<name>.txt` and drops blank lines and lines starting with `##`.

**Parsing rules.** The prefix regex is upstream's `LogRegex`
(`renderer/src/web/client-log/client-log.ts:11`), copied and not imported, because
that module pulls in Vue state. Strip a trailing `\r` first.
- A line without the prefix is an event **only** if it contains
  `***** LOG FILE OPENING *****`, giving `boundary/launch` with `at` taken from a
  leading date if present. Anything else without the prefix (continuation lines) is
  `null`.
- After the prefix, system lines start with `": "`. `received`, `lost`, `points`,
  `level` and `party` **require** that leading `": "`. That's what rejects chat
  (`#Name: …`, `@From Name: …`, `%`, `$`, `&`, and local chat `Name: …`).
- Patterns (applied to the text after the prefix; names are `.+?`, not `\S+`):
  - `area`: `^Generating level (\d+) area "([^"]+)" with seed (\d+)$`. Keep the code's
    case.
  - `boundary/connect`: `^Async connecting to `
  - `received` / `lost`: `^: (.+?) has (received|lost) (.+)\.$`. `stat` goes through
    `stripMarkup`.
  - `points`: `^: You have received (\d+|an?) (.+?) Skill Points?\.$`. `a`/`an` → 1.
    The pool `Passive` → `passive`, `Weapon Set Passive` → `weapon-set`, anything else →
    `other`.
  - `level`: `^: (.+?) \((.+)\) is now level (\d+)$`
  - `party`: `^: (.+?) has (joined|left) the area\.$`
  - `version`: `User agent: PoE \S*/tags/(\S+)`, unanchored, because the `[HTTP2]` tag
    sits before it.
  - `npc`: `^([^:#$%@&][^:]*): (.+)$`, only when `speakers` contains the speaker.
- `stripMarkup`: `[A|B]` → `B`, `[A]` → `A`. For example
  `+10% to [Resistances|Cold Resistance]` → `+10% to Cold Resistance`.

- [ ] **Step 1: Measure the shapes first (local, counts only).** Write a throwaway
  script **in the scratchpad, not the repo**. It streams `own/Logs/Client.txt` and, for
  each marker, prints how many lines contain it, how many each candidate pattern
  above matches, and up to 3 masked shapes (`[A-Za-z]`→`x`, `\d`→`9`, marker phrase
  kept) of lines that matched the marker but not the pattern. Expected, roughly
  (PRIOR_ART §1): area 8,701 · received 105 · lost 7 · points 314 · level 962 ·
  joined 753 · left 607 · opening 356. Adjust the patterns until the unmatched
  remainder is only chat-sigil lines. Write the fixtures from the masked shapes
  (prefix fields, `[INFO Client N]` vs `[DEBUG Client N]`, the version line's form).

- [ ] **Step 2: Write the fixtures.** One file per event kind, 3 to 8 lines each, with
  invented names and the measured prefix. Each file has positives and its lookalikes:
  - `received.txt`: markup with pipe, `[Charm]` without pipe, a name with a space, a
    non-ASCII name, and the same text as local chat and as `#` global chat (must be
    `null`);
  - `points.txt`: `a`, `an`, `2`, `Weapon Set Passive`, `Atlas`,
    `Genesis Tree Currency`;
  - `noise.txt`: `Tile hash:`, `Doodad hash:`, a continuation line with no prefix, a
    `[LOADING SCREEN]` line, a whisper `@From Brannoch: Testa has received…` (all
    `null`);
  - `npc.txt`: an allowlisted speaker, a non-allowlisted one, and a `#` line with the
    same text.

- [ ] **Step 3: Write the failing tests.** One `describe` per fixture file, asserting
  `readLineFixture(name).map(l => parseLine(l, SPEAKERS))` equals the full expected
  array, `null`s included. Pinned values include:
  ```ts
  expect(parseLine(AREA_G1_TOWN)).toEqual({ at: "2026/01/02 03:04:05", kind: "area", code: "G1_town", level: 15, seed: 1 });
  expect(stripMarkup("+1 [Charm] Slot")).toBe("+1 Charm Slot");
  // received.txt with the "Mira Vale" line:
  { kind: "received", name: "Mira Vale", stat: "+30 to Spirit" }
  // points.txt "Genesis Tree Currency" line:
  { kind: "points", pool: "other", amount: 1 }
  ```

- [ ] **Step 4: Run them and see them fail.**
  `cd renderer && npx --no -- vitest run specs/quest-tracker/parse-line.test.ts`.
  Expected: FAIL, because `parse-line` doesn't exist yet.

- [ ] **Step 5: Implement `events.ts` and `parse-line.ts`** to the rules above, then
  re-run. Expected: PASS.

- [ ] **Step 6: Commit** the fixtures, parser and tests:
  `Quest tracker: log line parser and line fixtures`. The body says the patterns were
  checked against a real log by counts only, and gives the counts.

### Task 2: Scenario builder

**Files:**
- Create: `renderer/src/web/quest-tracker/dev/scenario.ts`. It lives in `src/`, not
  `specs/`, because Phase 3's dev mode plays scenarios in the app.
- Test: `renderer/specs/quest-tracker/scenario.test.ts`

**Interfaces:**
- Consumes: `parseLine`, `QuestLogEvent` (Task 1).
- Produces:
  ```ts
  export type ChatChannel = "local" | "global" | "party" | "trade" | "guild" | "whisper";
  export class ScenarioLog {
    constructor(opts?: { start?: string /* "2026/01/02 03:04:05" */ });
    launch(version?: string): this;        // LOG FILE OPENING + User agent + Async connecting
    relog(): this;                         // Async connecting only
    restartGame(): this;                   // = launch()
    newCharacter(): this;                  // enter("G1_1", { level: 1 }); level 1 is never logged
    enter(code: string, opts?: { level?: number; seed?: number }): this; // towns get seed 1
    receive(name: string, stat: string): this;  // stat as logged, markup included
    lose(name: string, stat: string): this;
    points(amount: number, pool?: string): this; // default "Passive"; 1 → "a"
    levelUp(name: string, cls: string, level: number): this;
    partyJoin(name: string): this;
    partyLeave(name: string): this;
    npc(speaker: string, text: string): this;
    chat(channel: ChatChannel, name: string, text: string): this; // text gets "[fake] " prefix
    noise(): this;                         // one engine-noise line + one continuation line
    lines(): string[];
    text(): string;                        // lines joined with "\r\n", trailing "\r\n"
  }
  export function splitEvery(text: string, size: number): string[];
  ```
  The clock advances 1 s per line. Prefix fields copy Task 1's measured shape with fixed
  fake values.

- [ ] **Step 1: Write the failing tests.**
  - `scenario parses to the expected events`: `new ScenarioLog().launch().newCharacter().levelUp("Testa","Witch",2).receive("Testa","+10% to [Resistances|Cold Resistance]").points(1)`
    → `lines().map(l => parseLine(l))` with nulls removed equals
    `[boundary/launch, version, boundary/connect, area G1_1, level, received, points]`.
  - `chat and noise never parse`: every line from `chat(...)` for each channel (text
    `"Testa has received +30 to [Spirit|Spirit]."`) and from `noise()` parses to `null`.
  - `splitEvery round-trips`: `splitEvery(t, 7).join("") === t`.
  - `towns get seed 1`: `enter("G1_town")` parses to `seed: 1`.

- [ ] **Step 2: Run** `npx --no -- vitest run specs/quest-tracker/scenario.test.ts`.
  Expected: FAIL.

- [ ] **Step 3: Implement `ScenarioLog`.** It emits strings only, with no parser
  dependency at runtime.

- [ ] **Step 4: Re-run.** Expected: PASS.

- [ ] **Step 5: Commit**: `Quest tracker: scenario builder for fake logs`.

### Task 3: Privacy tripwire

**Files:**
- Create: `renderer/specs/quest-tracker/support/privacy-scan.ts`
- Test: `renderer/specs/quest-tracker/privacy.test.ts`

**Interfaces:**
- Produces:
  `scanText(text: string, privateNames: readonly string[]): { line: number; rule: "user-path" | "ipv4" | "chat" | "private-name" }[]`
  and `QUEST_TRACKER_PATHS: string[]`, relative to `renderer/`:
  `specs/quest-tracker`, `src/web/quest-tracker`, `public/data/quest-tracker`,
  `../main/specs/quest-tracker`, `../main/src/quest-tracker`, `../ipc/quest-log.ts`.
  Missing paths are skipped, because `public/data/quest-tracker` arrives in Phase 2.

**Rules:**
- `user-path`: `/[A-Za-z]:[\\/]{1,2}Users[\\/]{1,2}[^\\/<\s"'`]+/i`. A literal
  `<name>` placeholder passes.
- `ipv4`: `/\b(?:\d{1,3}\.){3}\d{1,3}\b/`, except `127.0.0.1` and `0.0.0.0`.
- `chat`: a log-shaped line whose text after the prefix starts with `[#$%@&]` and
  doesn't contain `[fake]`.
- `private-name`: whole-word, case-insensitive match of any name in
  `own/private-names.txt` (repo root, gitignored; one name per line; optional).
- **A failure message names file, line and rule, never the matched text.** CI logs are
  public, and a private name in the message would publish it.

- [ ] **Step 1: Write the failing tests.**
  - Self-tests of `scanText`: one positive and one negative per rule. Build the
    positives by concatenation (`"C:" + "\\Users\\" + "bob"`), so the scanner's scan of
    its own test file stays clean.
  - `committed quest-tracker files are clean`: walk `QUEST_TRACKER_PATHS`, run
    `scanText` on each file, and expect no findings, reporting `path:line rule`.
  - `private names` runs only if `../own/private-names.txt` exists (`it.runIf`).
    Otherwise it is skipped, and the test title says it's skipped.

- [ ] **Step 2: Run** `npx --no -- vitest run specs/quest-tracker/privacy.test.ts`.
  Expected: FAIL, because `privacy-scan` doesn't exist yet.

- [ ] **Step 3: Implement `privacy-scan.ts`.** Then re-run. Expected: PASS, with zero
  findings over Tasks 1–2's files.

- [ ] **Step 4: Commit**: `Quest tracker: privacy tripwire over fixtures and data`.

### Task 4: Main-side log reader

**Files:**
- Create: `ipc/quest-log.ts` (shared; new file, so no upstream conflict)
- Create: `main/src/quest-tracker/line-splitter.ts`
- Create: `main/src/quest-tracker/QuestLogReader.ts` (no `electron` import, so it is
  testable)
- Test: `main/specs/quest-tracker/line-splitter.test.ts`,
  `main/specs/quest-tracker/reader.test.ts`,
  `main/specs/quest-tracker/real-log.local.test.ts`

**Interfaces:**
- Produces (`ipc/quest-log.ts`):
  ```ts
  export const QUEST_LOG_MARKERS: readonly string[]; // the 10 substrings, Global constraints
  export function isQuestLogMarker(line: string): boolean;
  export type QuestLogStatus = "off" | "no-file" | "replaying" | "following" | "error";
  export type QuestLogMessage =
    | { kind: "snapshot"; clientId: string; generation: number; status: QuestLogStatus; lines: string[] }
    | { kind: "live"; generation: number; from: number; lines: string[] }
    | { kind: "reset"; generation: number; status: QuestLogStatus };
  ```
- Produces (`line-splitter.ts`): `class LineSplitter { push(chunk: Buffer): string[] }`.
  It uses `StringDecoder("utf8")`, carries the partial last line, strips `\r`, and
  drops empty lines.
- Produces (`QuestLogReader.ts`):
  ```ts
  export class QuestLogReader {
    constructor(opts: { onLive: (generation: number, from: number, lines: string[]) => void;
                        onReset: (generation: number, status: QuestLogStatus) => void;
                        chunkSize?: number /* default 1 MiB */ });
    open(path: string): Promise<void>;  // close previous; full replay; generation++; then onReset
    poll(): Promise<void>;              // append, or full replay on shrink/replace
    close(): Promise<void>;             // status "off", cache cleared, onReset
    snapshot(): { generation: number; status: QuestLogStatus; lines: string[] };
    get status(): QuestLogStatus;
  }
  ```

**Behaviour:**
- Replay reads `chunkSize` chunks through a `FileHandle`. Each chunk goes through
  `LineSplitter`, is filtered by `isQuestLogMarker`, and is appended to the cache.
  Then `await new Promise(setImmediate)`. During replay the status is `replaying` and
  no `onLive` fires. At the end: status `following`, `onReset`.
- A partial last line stays in the splitter until its newline arrives. It is never
  cached half-done.
- **Fingerprint:** the first `min(size, 1024)` bytes at open. On each poll, if
  `size < offset`, or the stored prefix no longer matches the file's first bytes, run
  a full replay (new generation). Otherwise read `[offset, size)`. While the file is
  shorter than 1 KiB, extend the stored prefix as it grows.
- **Serialised:** a `poll()` or `open()` during a running one doesn't run in
  parallel. It sets a pending flag, and one more poll runs after the current one.
- A missing file gives status `no-file`; other I/O errors give `error`, logged once.

- [ ] **Step 1: Write the failing `line-splitter` tests.**
  - `carries a partial line across pushes`: `push("a\nb")` → `["a"]`, then
    `push("c\n")` → `["bc"]`.
  - `keeps a multibyte name split across chunks`:
    `Buffer.from("Ölvir has\n")` pushed in two parts split inside `Ö`'s 2 bytes →
    `["Ölvir has"]`.
  - `CRLF split between chunks`: `push("x\r")` → `[]`, then `push("\ny\r\n")` →
    `["x","y"]`.
  - `drops empty lines`: `"\r\n\r\nz\r\n"` → `["z"]`.

- [ ] **Step 2: Write the failing `reader` tests.** They use a temp dir
  (`fs.mkdtemp(os.tmpdir())`), write and append files with `fs.appendFile`, call
  `poll()` directly, and use `chunkSize: 16` to force many boundaries. Marker lines
  are hand-written in the measured prefix shape (main can't import the renderer's
  scenario builder).
  - `replays only marker lines, then reports following`
  - `follows appended lines with increasing from`: append 2 markers + 1 noise, poll →
    `onLive(gen, n, [m1, m2])`.
  - `holds a partial last line until its newline`: append without `\n`, poll → no
    `onLive`. Append the rest, poll → one complete line.
  - `full replay when the file shrinks`: generation +1, `onReset`, cache = new content.
  - `full replay when the file is replaced by a longer one` (Review focus 3): the same
    first line length but different bytes.
  - `concurrent polls neither duplicate nor reorder` (Review focus 4):
    `await Promise.all([poll(), poll(), poll()])` after one append → the cache holds
    each new line once, in order.
  - `missing file → no-file; close() → off with an empty snapshot`.

- [ ] **Step 3: Run** `cd main && npx --no -- vitest run specs/quest-tracker`.
  Expected: FAIL (modules missing).

- [ ] **Step 4: Implement** `ipc/quest-log.ts`, `line-splitter.ts`, then
  `QuestLogReader.ts`. Re-run. Expected: PASS.

- [ ] **Step 5: Real-log measurement test (local only).**
  `real-log.local.test.ts` is `describe.runIf(exists)` over
  `../own/Logs/Client.txt`, overridable with `EE2_QT_LOG`. It opens the reader with
  `perf_hooks.monitorEventLoopDelay({ resolution: 10 })` enabled. It prints
  **counts only**: bytes, total lines, marker lines cached, replay ms, max and p99
  event-loop delay (ms). It asserts `max < 50` ms (Decision 3). Run it and record the
  numbers for the commit message.

- [ ] **Step 6: Commit**: `Quest tracker: main-side log reader (replay, follow,
  shrink/replace)`. The body gives the measured replay time and event-loop delay, and
  why there is no worker.

### Task 5: IPC events, host-config hook, service and renderer feed

**Files:**
- Modify: `ipc/types.ts`. Add `questTracker: { enabled: boolean }` to `HostConfig`,
  and two members to the `IpcEvent` union:
  `IpcQuestLog = Event<"MAIN->CLIENT::quest-log", QuestLogMessage>` and
  `IpcQuestLogResync = Event<"CLIENT->MAIN::quest-log-resync", { clientId: string }>`.
- Modify: `renderer/src/web/Config.ts` `getConfigForHost()` (~line 857):
  `questTracker: { enabled: config.widgets.some((w) => w.wmType === "quest-tracker") }`.
- Create: `main/src/quest-tracker/log-path.ts`. It holds a copy of `GameLogWatcher`'s
  `POSSIBLE_PATH` (that one isn't exported, and importing it would drag in upstream's
  class) plus `resolveQuestLogPath(clientLog: string): Promise<string | null>`, which
  uses `guessFileLocation` from `host-files/utils`.
- Create: `main/src/quest-tracker/QuestLogService.ts`
- Modify: `main/src/main.ts`. Construct the service next to `gameLogWatcher`, and call
  `questLog.restart(cfg.clientLog ?? "", cfg.questTracker?.enabled === true)` inside
  the `update-host-config` handler.
- Create: `renderer/src/web/quest-tracker/log/feed.ts`
- Test: `main/specs/quest-tracker/service.test.ts`,
  `renderer/specs/quest-tracker/feed.test.ts`
- Modify: `LOCAL_DIVERGENCE.md`. A new row **11. Quest tracker** lists the three
  upstream files touched so far (`ipc/types.ts`, `main/src/main.ts`,
  `renderer/src/web/Config.ts`). Its "Drop it when" is "never; it's a fork feature",
  and its "Careful" says the `HostConfig` field must stay optional-read in main. Phase
  3 adds more files to this row.

**Interfaces:**
- Consumes: `QuestLogReader`, `QuestLogMessage` (Task 4), `ServerEvents` (`main/src/server.ts`).
- Produces (`QuestLogService.ts`):
  ```ts
  export class QuestLogService {
    constructor(server: ServerEvents, logger: { write(msg: string): void },
                deps?: { resolvePath?: (clientLog: string) => Promise<string | null>;
                         watch?: (path: string, onChange: () => void) => () => void });
    restart(clientLog: string, enabled: boolean): Promise<void>;
  }
  ```
  - Default `watch` is `fs.watchFile(path, { interval: 500 })`, returning an unwatch
    function.
  - `restart` is a no-op when `(enabled, clientLog)` is unchanged, because
    `update-host-config` arrives on every Save.
  - On a change, it closes and reopens, which means a new replay.
  - Reader callbacks map to broadcasts: `{ kind: "live" }` and `{ kind: "reset" }`.
  - `CLIENT->MAIN::quest-log-resync` broadcasts
    `{ kind: "snapshot", clientId, ...reader.snapshot() }`, and does so also when off
    (status `off`, no lines).
- Produces (`feed.ts`):
  ```ts
  export class QuestLogFeed {
    constructor(clientId: string, h: {
      onReplay: (lines: string[]) => void;  // full history; consumer resets its engine first
      onLive: (lines: string[]) => void;
      onStatus: (s: QuestLogStatus) => void;
      requestResync: () => void;
    });
    start(): void;                 // requestResync()
    handle(msg: QuestLogMessage): void;
  }
  ```
  How `handle` treats each message:
  - A `snapshot` for another `clientId` is ignored.
  - Its own snapshot sets `generation` and `next = lines.length`, then calls
    `onReplay` and `onStatus`.
  - A `live` batch from another generation, or with `from > next` (a gap), calls
    `requestResync()`.
  - Otherwise the batch's lines from index `next - from` onward are passed on, and
    `next` advances.
  - A `reset` with a different generation calls `requestResync()`; then `onStatus`.
  - Before its first snapshot, live batches are dropped (the snapshot will hold them).

- [ ] **Step 1: Write the failing `feed` tests** (Review focus 5):
  - `ignores other clients' snapshots`;
  - `live before snapshot is dropped, snapshot then live in order`;
  - `overlapping live batch passes only the new tail`: snapshot of 5 lines, then
    `live from 3, 4 lines` → `onLive` gets the last 2;
  - `gap requests resync`;
  - `new generation on reset or live requests resync`.

- [ ] **Step 2: Write the failing `service` tests.** They use a fake `ServerEvents`
  that records `sendEventTo` and keeps `onEventAnyClient` handlers, a temp file,
  `resolvePath: async p => p`, and a `watch` that captures `onChange`.
  - `disabled: resync answers off with no lines`;
  - `enable replays and broadcasts reset, resync returns the cache tagged with clientId`;
  - `onChange then poll broadcasts a live batch`;
  - `same config twice does not replay again`;
  - `changing the path replays the new file`.

- [ ] **Step 3: Run both suites.** Expected: FAIL.

- [ ] **Step 4: Implement** the `ipc/types.ts` additions, `log-path.ts`,
  `QuestLogService.ts`, `feed.ts`, the `Config.ts` and `main.ts` hooks, and the
  ledger row. Re-run both suites. Expected: PASS.

- [ ] **Step 5: Commit**: `Quest tracker: IPC events, host-config hook, log service and
  renderer feed`. The body states decision 1 (clientId broadcast instead of a
  per-socket reply, and why).

### Task 6: Renderer real-log parse check (local only)

**Files:**
- Test: `renderer/specs/quest-tracker/real-log.local.test.ts`

**Interfaces:** Consumes `isQuestLogMarker` (`@ipc/quest-log`) and `parseLine`.

- [ ] **Step 1: Write the test.** It is `describe.runIf(exists)` over
  `../own/Logs/Client.txt` (`EE2_QT_LOG` overrides), and streams the file with
  `readline`. For each marker line it counts by marker substring: total, parsed, and
  failed. Failed lines whose text after the prefix starts with a chat sigil, or don't
  start with `": "` for the `": "` kinds, are counted apart as `chat-like`. For other
  failures it prints up to 3 masked shapes per marker (Task 1 masking). It prints
  counts and masked shapes only, and asserts `failed (excluding chat-like) === 0`
  (DESIGN §9: "~0 before Phase 2").

- [ ] **Step 2: Run** `npx --no -- vitest run specs/quest-tracker/real-log.local.test.ts`.
  Expected: PASS with the report. If anything fails, fix the parser and add the masked
  shape as a fixture line with invented values, then go back to Task 1's tests.

- [ ] **Step 3: Commit**: `Quest tracker: local real-log parse check (counts only)`.
  The body gives the counts.

### Task 7: Run-app skill, CI step, docs

**Files:**
- Create: `.claude/skills/run-app/SKILL.md`. Use superpowers:writing-skills and read
  `concise-writing-devvm` first.
- Modify: `.github/workflows/ci.yml` (**only after the owner's explicit OK in this
  session**)
- Modify: `ROADMAP.md` §11 "Next:" line, and `notes/quest-tracker/SOURCES.md` "In code"
  (list the Phase 1 files)

- [ ] **Step 1: Write the skill.** It covers starting the app in the DevVM:
  1. `renderer && npm run dev` in one background shell.
  2. Wait for Vite's ready line.
  3. `main && npm run dev` in a second shell, with `ELECTRON_RUN_AS_NODE` removed from
     its environment (VS Code terminals set it, and Electron then runs as plain Node).
  4. Browser mode in dev is `http://localhost:5173`, not `127.0.0.1`: Vite binds
     localhost only, and 8584 serves only `/config` and `/events`.
  5. Stop both when done.
  6. What can't be checked there: the game, hotkeys, the overlay.
  The skill also states the precondition (the install from CLAUDE.md), how long start
  takes, and how to tell it failed.
  **Verify it once by following it:** start, load 5173 in a browser and see the UI, then
  stop. Say in the commit whether that worked.

- [ ] **Step 2: Ask the owner** to approve this CI step, placed after "Renderer lint":
  ```yaml
      # Scoped: the full renderer suite still has the upstream augment.test.ts
      # failure (see above). The *.local.test.ts files skip without own/Logs.
      - name: Quest-tracker tests
        working-directory: renderer
        run: npx --no -- vitest run specs/quest-tracker
  ```
  Main's quest-tracker tests already run under "Main tests". Add the step only on a yes.

- [ ] **Step 3: Full verification.** Run once, all together:
  - `cd renderer && npx --no -- vue-tsc --noEmit && npm run lint && npx --no -- vitest run specs/quest-tracker`
  - `cd main && npx --no -- tsc --noEmit && npm run lint && npx --no -- vitest run && node build/script.mjs --prod`

  Expected: all green. The main bundle builds with `ipc/quest-log.ts` included.
  Record the counts.

- [ ] **Step 4: Commit** the skill, the CI step (if approved) and the doc updates.
  Then push and open a PR into `feat/0.16.3-tonna.1`. The PR body states what was
  verified (typecheck, lint, tests, real-log counts) and what was **not**: the reader
  running inside the live app. No widget enables it yet; that's Phase 3.
