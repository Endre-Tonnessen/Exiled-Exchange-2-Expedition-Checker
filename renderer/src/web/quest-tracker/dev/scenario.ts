// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// Builder for fake Client.txt logs, used by tests and (Phase 3) the app's dev mode.
// Prefix shape copied from the measured line fixtures; all names and ids are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

export type ChatChannel = "local" | "global" | "party" | "trade" | "guild" | "whisper";

const CHAT_PREFIX: Record<ChatChannel, string> = {
  local: "",
  global: "#",
  party: "%",
  trade: "$",
  guild: "&",
  whisper: "@From ",
};

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** A client version of the early-access era (4.x): a reward line comes for every
 * `texts` buff taken. `launch()`'s default, so a test that needs 1.0 says so. */
export const EARLY_ACCESS_TEST_VERSION = "4.5.3";
/** A client version of the release era (1.0 on): the log names no text reward. */
export const RELEASE_TEST_VERSION = "1.0.0";

export class ScenarioLog {
  private out: string[] = [];
  private clock: number;
  private millis = 111111111;
  private nextSeed = 1000;

  constructor(opts: { start?: string } = {}) {
    const m = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(
      opts.start ?? "2026/01/02 03:04:05",
    );
    if (!m) throw new Error("ScenarioLog: start must be YYYY/MM/DD hh:mm:ss");
    const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
    this.clock = Date.UTC(y, mo - 1, d, h, mi, s);
  }

  private stamp(): string {
    const t = new Date(this.clock);
    this.clock += 1000;
    this.millis += 1000;
    return (
      `${t.getUTCFullYear()}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCDate())} ` +
      `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}`
    );
  }

  private line(text: string, level: "INFO" | "DEBUG" = "INFO"): this {
    this.out.push(`${this.stamp()} ${this.millis} a1b2c3d4 [${level} Client 4242] ${text}`);
    return this;
  }

  launch(version = EARLY_ACCESS_TEST_VERSION): this {
    this.out.push(`${this.stamp()} ***** LOG FILE OPENING *****`);
    this.line(`[HTTP2] User agent: PoE poe2_fake/tags/${version} Testagent 1`);
    return this.relog();
  }

  relog(): this {
    return this.line("Async connecting to game.example.invalid:6112");
  }

  restartGame(): this {
    return this.launch();
  }

  newCharacter(): this {
    return this.enter("G1_1", { level: 1 });
  }

  enter(code: string, opts: { level?: number; seed?: number } = {}): this {
    const seed = opts.seed ?? (/town/i.test(code) ? 1 : this.nextSeed++);
    return this.line(
      `Generating level ${opts.level ?? 1} area "${code}" with seed ${seed}`,
      "DEBUG",
    );
  }

  receive(name: string, stat: string): this {
    return this.line(`: ${name} has received ${stat}.`);
  }

  lose(name: string, stat: string): this {
    return this.line(`: ${name} has lost ${stat}.`);
  }

  points(amount: number, pool = "Passive"): this {
    const noun = amount === 1 ? "Point" : "Points";
    const count = amount === 1 ? (/^[AEIOU]/i.test(pool) ? "an" : "a") : String(amount);
    return this.line(`: You have received ${count} ${pool} Skill ${noun}.`);
  }

  levelUp(name: string, cls: string, level: number): this {
    return this.line(`: ${name} (${cls}) is now level ${level}`);
  }

  partyJoin(name: string): this {
    return this.line(`: ${name} has joined the area.`);
  }

  partyLeave(name: string): this {
    return this.line(`: ${name} has left the area.`);
  }

  npc(speaker: string, text: string): this {
    return this.line(`${speaker}: ${text}`);
  }

  chat(channel: ChatChannel, name: string, text: string): this {
    return this.line(`${CHAT_PREFIX[channel]}${name}: [fake] ${text}`);
  }

  noise(): this {
    this.line("Tile hash: 1234567890 (Testa)");
    this.out.push("    continuation line with no prefix 9");
    return this;
  }

  lines(): string[] {
    return [...this.out];
  }

  text(): string {
    return this.out.map((l) => `${l}\r\n`).join("");
  }
}

/** Cuts `text` into pieces of at most `size` chars; joined they give `text` back. */
export function splitEvery(text: string, size: number): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i += size) parts.push(text.slice(i, i + size));
  return parts;
}
