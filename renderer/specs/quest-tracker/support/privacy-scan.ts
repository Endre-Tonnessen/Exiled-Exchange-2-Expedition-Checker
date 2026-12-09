// Privacy tripwire for committed quest-tracker files: user paths, IPv4 addresses,
// real-looking chat lines and (optionally) private names. Reports line and rule only,
// never the matched text, because CI logs are public.
// Read notes/quest-tracker/SOURCES.md before updating.

export type PrivacyRule = "user-path" | "ipv4" | "chat" | "private-name";
export type PrivacyFinding = { line: number; rule: PrivacyRule };

/** Relative to `renderer/`. Missing paths are skipped (some arrive in later phases). */
export const QUEST_TRACKER_PATHS: string[] = [
  "specs/quest-tracker",
  "src/web/quest-tracker",
  "src/showcase",
  "public/data/quest-tracker",
  "../main/specs/quest-tracker",
  "../main/src/quest-tracker",
  "../ipc/quest-log.ts",
];

const USER_PATH = /[A-Za-z]:[\\/]{1,2}Users[\\/]{1,2}[^\\/<\s"'`]+/i;
const IPV4 = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const IPV4_ALLOWED = new Set(["127.0.0.1", "0.0.0.0"]);
const LOG_PREFIX =
  /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2} \d+ [a-f0-9]+ \[\S+ \S+ \S+\] (.*)$/;
const CHAT_START = /^[#$%@&]/;
// Invented speakers used in the committed fixtures: their chat lookalikes are deliberate.
const INVENTED_SPEAKERS = new Set([
  "Testa",
  "Brannoch",
  "Vessa",
  "Gorrim",
  "Mira Vale",
  "Ölvir",
]);
const CHAT_SENDER = /^[#$%@&](?:From )?([^:]*):/;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function scanText(text: string, privateNames: readonly string[]): PrivacyFinding[] {
  const names = privateNames
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRe(n)}(?![\\p{L}\\p{N}_])`, "iu"));
  const findings: PrivacyFinding[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const at = (rule: PrivacyRule) => findings.push({ line: i + 1, rule });
    if (USER_PATH.test(line)) at("user-path");
    if ((line.match(IPV4) ?? []).some((ip) => !IPV4_ALLOWED.has(ip))) at("ipv4");
    const body = LOG_PREFIX.exec(line)?.[1];
    if (body !== undefined && CHAT_START.test(body) && !body.includes("[fake]")) {
      const sender = CHAT_SENDER.exec(body)?.[1];
      if (sender === undefined || !INVENTED_SPEAKERS.has(sender)) at("chat");
    }
    if (names.some((re) => re.test(line))) at("private-name");
  });
  return findings;
}
