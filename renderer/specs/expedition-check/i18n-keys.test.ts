// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// The Expedition texts and the code that shows them: a missing text shows as its key in game,
// and a left-over one is kept and translated for nothing.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { RUNE_GROUPS } from "@/web/expedition-check/rune-groups";

const ec = resolve(__dirname, "../../src/web/expedition-check");
const texts: Record<string, string> = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../public/data/en/app_i18n.json"),
    "utf8",
  ),
).expedition_check;

const sources = new Map(
  readdirSync(ec)
    .filter((name) => /\.(vue|ts)$/.test(name))
    .map((name) => [name, readFileSync(resolve(ec, name), "utf8")]),
);

/** A key standing in the code as a whole string, ":key", or as expedition_check.key. */
const used = new Set(
  [...sources.values()].flatMap((source) =>
    [
      ...source.matchAll(/(["'`]):([a-z0-9_]*[a-z0-9])\1/g),
      ...source.matchAll(/\bexpedition_check\.()([a-z0-9_]*[a-z0-9])\b/g),
    ].map((match) => match[2]),
  ),
);

/** Keys that are put together while the app runs, each with the file that does it. */
const BUILT: Record<string, string[]> = {
  "RegionGuide.vue": ["fit_good", "fit_bad"],
  "scan-status.ts": [
    "ocr_status_ok",
    "ocr_status_failed",
    "ocr_status_unknown",
  ],
  "settings-preview.ts": [
    "legend_great",
    "legend_dangerous",
    "legend_rated",
    "legend_unrated",
    "legend_plain",
    "legend_unread",
  ],
  "settings-rune-ratings.vue": RUNE_GROUPS.flatMap((g) => [
    `group_${g}`,
    `meaning_${g}`,
  ]),
};
const built = Object.values(BUILT).flat();

describe("the expedition_check texts", () => {
  it("has a text for every key the code shows", () => {
    expect([...used, ...built].filter((key) => !(key in texts))).toEqual([]);
  });

  it("has no text that nothing shows", () => {
    expect(
      Object.keys(texts).filter(
        (key) => !used.has(key) && !built.includes(key),
      ),
    ).toEqual([]);
  });

  it("lists built keys in files that exist", () => {
    expect(Object.keys(BUILT).filter((file) => !sources.has(file))).toEqual([]);
  });
});
