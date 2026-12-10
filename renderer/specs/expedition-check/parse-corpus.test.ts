import { describe, it, expect } from "vitest";
import corpus from "../fixtures/expedition/parse-corpus.json";
import { normalize, parseLine } from "@/web/expedition-check/parsing";
import { normalizeComboRowText } from "@/web/expedition-check/rune-identity";
// Relative path out of the package on purpose: the module imports nothing, so
// it loads in a plain test process, and testing the real function beats a copy
// that could drift. (No other renderer spec crosses packages.)
import { normalizeQuantityPrefix } from "../../../main/src/vision/ocr-text-repair";

// Third-party OCR misread cases (RuneshapePriceChecker, PoeAncientsPriceHelper;
// see ../fixtures/expedition/NOTICE.md) pushed through the chain the app runs:
// normalizeQuantityPrefix (main) -> parseLine (renderer, prices) and
// normalizeComboRowText (renderer, runes).
//
// Where their expected output differs from ours, that is information, not a
// failure: each such entry is listed below with the reason, and the test checks
// it is STILL a disagreement, so fixing the parser forces the list to shrink.
// The expectations are the sources' own, never filled in from our output.

interface Entry {
  raw: string;
  qty: number;
  name: string;
  source: "RS" | "PA";
}

type Verdict = "price-check" | "rune-identity";

// raw -> [which check disagrees, one-line reason]. Keys are unique across
// sources (checked by a test below).
const KNOWN_DISAGREEMENTS: Record<string, [Verdict[], string]> = {
  "I Chaos Orb": [
    ["rune-identity"],
    'Price path drops the lone "I" token; the rune path keeps it (cleaned "I Chaos Orb", quantity null): its garbled-marker rule needs a trailing x.',
  ],
  "l Chaos Orb": [
    ["rune-identity"],
    'Same as "I Chaos Orb": a lone look-alike "l" stays in the rune path\'s cleaned text.',
  ],
  "O Chaos Orb": [
    ["price-check", "rune-identity"],
    'RS reads a lone "O" as quantity 2; we treat it as leading noise (qty 1) and the rune path keeps it in cleaned. Nothing in the string says it was a 2, so RS\'s answer is a guess.',
  ],
  "Uncut Skill Cem Level 19": [
    ["price-check"],
    'RS drops the gem level; parseLine keeps "level 19" in the name. Gem rows are resolved later by resolveGemKey, so this is only a disagreement about where the level is removed.',
  ],
  "0RB OF ALCHEMY": [
    ["price-check", "rune-identity"],
    'RS reads the leading 0 as qty 2 and recovers "Orb of Alchemy"; we drop "0RB" as noise and keep "alchemy" (qty 1), which will not price-match. Rune path keeps the whole line, no quantity.',
  ],
  "5Exalted Orb": [
    ["price-check"],
    'RS splits a glued digit off the name (qty 5); we need an "Nx" marker, so qty is 1 and the name "5exalted orb". The rune path agrees with ours.',
  ],
  "1 Orb of Alchemy": [
    ["rune-identity"],
    'Bare "1" with no x: the price path strips it; the rune path leaves it in cleaned with quantity null.',
  ],
  "1 Exalted Orb": [
    ["rune-identity"],
    'Same as "1 Orb of Alchemy": a bare digit prefix stays in the rune path\'s cleaned text.',
  ],
  "3 x Divine Orb": [
    ["rune-identity"],
    'Space before the x: the price path reads qty 3, the rune path\'s /^\\s*(\\d+)x\\s+/ needs them adjacent, so quantity is null and "3 x" stays in cleaned. A real quantity loss.',
  ],
  "1 mystic alloy": [
    ["rune-identity"],
    'Bare "1" prefix, as in "1 Orb of Alchemy". (PA\'s input is already lowercased by its own normaliser.)',
  ],
  "1 1 adaptive alloy": [
    ["rune-identity"],
    "Two junk digits: the price path strips both, the rune path neither. PA states no quantity; the corpus says 1.",
  ],
  "e l8 n 1x the greatwolf s rune of willpower": [
    ["rune-identity"],
    "Junk tokens before the Nx marker: the price path skips to the marker; the rune path matches a marker only at the line start, so it keeps all of it and loses qty 1.",
  ],
  "oa a 1x greater orb of transmutation": [
    ["rune-identity"],
    "Same as the previous entry: junk before the marker defeats the start-anchored rune-path regex.",
  ],
  "b l38 unique quarterstaff": [
    ["rune-identity"],
    "Junk tokens and no marker: the price path strips them, the rune path keeps them in cleaned.",
  ],
};

function priceCheckAgrees(e: Entry): boolean {
  const row = parseLine(normalizeQuantityPrefix(e.raw));
  return (
    row !== null && row.quantity === e.qty && row.name === normalize(e.name)
  );
}

// The rune path must agree with the price path on what the row is. Compared
// against parseLine's own reading, not only the source's, so a divergence
// between our two parsers shows up even when both miss the source's answer.
function runeIdentityAgrees(e: Entry): boolean {
  const row = parseLine(normalizeQuantityPrefix(e.raw));
  const combo = normalizeComboRowText(normalizeQuantityPrefix(e.raw));
  if (row === null) return false;
  return (
    (combo.quantity ?? 1) === row.quantity &&
    normalize(combo.cleaned) === row.name
  );
}

describe("parse corpus (RS + PA)", () => {
  const entries = corpus as Entry[];

  it("has unique raw strings, so KNOWN_DISAGREEMENTS keys are unambiguous", () => {
    const raws = entries.map((e) => e.raw);
    expect(new Set(raws).size).toBe(raws.length);
  });

  it("lists only raws that are in the corpus", () => {
    const raws = new Set(entries.map((e) => e.raw));
    for (const k of Object.keys(KNOWN_DISAGREEMENTS)) {
      expect(raws.has(k), k).toBe(true);
    }
  });

  for (const e of entries) {
    const known = KNOWN_DISAGREEMENTS[e.raw];
    const label = `${e.source}: ${JSON.stringify(e.raw)}`;

    it(`price check: ${label}`, () => {
      const agrees = priceCheckAgrees(e);
      if (known?.[0].includes("price-check")) {
        expect(agrees, "now agrees: remove from KNOWN_DISAGREEMENTS").toBe(
          false,
        );
      } else {
        expect(agrees).toBe(true);
      }
    });

    it(`rune identity: ${label}`, () => {
      const agrees = runeIdentityAgrees(e);
      if (known?.[0].includes("rune-identity")) {
        expect(agrees, "now agrees: remove from KNOWN_DISAGREEMENTS").toBe(
          false,
        );
      } else {
        expect(agrees).toBe(true);
      }
    });
  }
});
