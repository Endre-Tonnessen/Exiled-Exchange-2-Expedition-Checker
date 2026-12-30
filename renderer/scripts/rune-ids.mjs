// Every Expedition rune, by the id the app uses: the one list both data scripts and the data
// tests check against (34 on 2026-12-29). An id that isn't here fails them on purpose: it
// means GGG added or renamed a rune (or poe2db's page changed), and someone should look
// before the data ships. Add it here once it's
// understood, and never just swap a renamed one: specs/expedition-check/rune-ratings-data.test.ts
// says what presets need then.
export const KNOWN_RUNES = new Set([
  "adaptive",
  "arcane",
  "bait",
  "bloodletting",
  "bond",
  "celestial",
  "cold",
  "cyclonic",
  "death",
  "earth",
  "electrocuting",
  "fire",
  "life",
  "lightning",
  "momentum",
  "moon",
  "oath",
  "opulent",
  "power",
  "prismatic",
  "protective",
  "rage",
  "rebirth",
  "sky",
  "soul",
  "stone",
  "tempest",
  "tidal",
  "time",
  "toxic",
  "vision",
  "volcanic",
  "ward",
  "wisdom",
]);
