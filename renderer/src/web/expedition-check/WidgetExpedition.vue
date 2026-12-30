<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <Widget :config="config" move-handles="corners" :inline-edit="false">
    <!-- Tønna was here. Probably at 2 AM. -->
    <!-- The messages get a fixed width, or they squeeze to one word per line; the rows
         size themselves. -->
    <div data-origin="tonna-expedition" :style="rows.length ? undefined : { width: '26ch' }">
      <div v-if="!config.region" class="widget-default-style p-3 text-gray-100 text-lg text-gray-500">
        {{ t(":no_region") }}
      </div>
      <!-- WHILE PLAYING, renders nothing at all unless the Combinations panel
           is actually on screen: "no rows" is the normal state for most of a
           session, and a placeholder for it meant a permanent box sitting over
           the game while just clearing a map.
           WHILE THE OVERLAY IS FOCUSED, always renders - because then the user
           is looking at the widget rather than through it. That covers showing
           it from the widget menu (with nothing rendered there is no widget to
           see, position, or believe in) and reading the last results while
           changing settings. `overlayActive` is false during normal
           click-through play, which is what keeps the two cases apart.
           showScanAck is the third case: a hotkey scan that found nothing says
           so briefly, so a keypress is never silently ignored. -->
      <!-- A broken check outranks every other state, and shows during
           click-through play too: the player must see that prices are not coming
           (W8, e.g. a missing OCR language pack). It clears on the next good scan. -->
      <div
        v-else-if="ocrStatus?.error"
        class="widget-default-style p-3 text-gray-100 text-sm"
        style="max-width: 28rem; white-space: normal; overflow-wrap: anywhere"
      >
        {{ t(":ocr_failed", [ocrStatus.error]) }}
      </div>
      <template v-else-if="panelOpen || showScanAck || overlayActive">
        <!-- Two different empty states, because they answer different
             questions. With the panel open, "nothing recognized" is a result
             and possibly a problem (bad region, unreadable text). With the
             overlay merely focused and no panel at all, nothing is wrong - the
             widget just needs to be VISIBLE and big enough to hover, so it can
             be dragged and its edit button reached. Naming the widget is what
             makes it identifiable among other widgets in edit mode. -->
        <div
          v-if="rows.length === 0 && !panelOpen && !showScanAck"
          class="widget-default-style p-3 text-gray-500"
        >
          <div class="text-gray-100 text-lg">{{ t(":name") }}</div>
          <div class="text-sm">
            {{ config.continuousScan ? t(":idle_watching") : t(":idle_hotkey", [config.hotkey ?? "-"]) }}
          </div>
        </div>
        <div
          v-else-if="rows.length === 0"
          class="widget-default-style p-3 text-gray-100 text-lg text-gray-500"
        >
          {{
            t(
              emptyReason(lastEmptyLineCount) === "no-text"
                ? ":no_text"
                : ":no_reward_rows",
            )
          }}
        </div>
        <!-- Sized to the same on-screen height as the capture region (regionHeightVh)
             so each row's `top: Y%` lands next to its actual row in the game panel,
             rather than the rows being stacked top-to-bottom in a separate list.
             All rows share one grid cell: each box fits its own text, and the widget gets
             the width of the widest, which absolute positioning would not give it. -->
        <div v-else class="grid justify-items-start items-start" :style="{ height: regionHeightVh }">
          <div
            v-for="(row, i) in rows"
            :key="i"
            class="widget-default-style relative px-3 py-1.5"
            :style="rowStyle(row)"
          >
            <ExpeditionRow
              :row="row"
              :mode="config.trackRunes ? config.runeDisplay : null"
              :names="config.rewardNames"
              :price-class="priceColorClass(row)"
            />
          </div>
        </div>
        <!-- Outside the positioned block on purpose: rows there are placed by
             their Y% and a line inside would collide with them. -->
        <div
          v-if="
            rows.length > 0 &&
            showFitBoxHint({
              trackRunes: config.trackRunes === true,
              pricedRows: rows.filter((r) => r.priceText !== '?').length,
              runeReply: runeReply && { ...runeReply, rows: runeReply.rows.length },
              pricedPressTime,
              allUnread: rows.every((r) => r.priceText === '?' || r.runesUnread),
            })
          "
          class="widget-default-style px-3 py-1 text-sm text-yellow-400"
          style="max-width: 26rem; white-space: normal"
        >
          {{ t(":runes_none") }}
        </div>
      </template>
      <!-- Only while the overlay has the mouse: when it goes back to the game, no
           mouseleave comes to close the box. -->
      <RunePopup v-if="config.trackRunes && overlayActive" :pointed="pointedRune" />
      <div
        v-if="config.showRawOcr && rawRows.length"
        class="widget-default-style mt-1 p-2 text-sm text-gray-500"
      >
        <div v-for="(row, i) in rawRows" :key="i">{{ row.text }}</div>
      </div>
    </div>
  </Widget>
</template>

<script lang="ts">
import type { WidgetSpec } from "../overlay/interfaces";

export default {
  widget: {
    type: "expedition-check",
    instances: "multi",
    addOnce: true,
    trNameKey: "expedition_check.name",
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import {
  shallowRef,
  computed,
  inject,
  provide,
  watch,
  onMounted,
  onUnmounted,
  nextTick,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import { AppConfig, pushHostConfig } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import { displayRounding, usePoeninja } from "@/web/background/Prices";
import type { WidgetManager } from "../overlay/interfaces";
import type { ExpeditionWidget } from "../overlay/widgets";
import Widget from "../overlay/Widget.vue";
import { keepOneCopy } from "../overlay/keep-one-copy";
import { openWidgetSettings } from "../overlay/open-widget-settings";
import { settingsToOpenOnAdd } from "./open-on-add";
import { looksLikeGemReward, normalize, parseLine } from "./parsing";
import { buildExactPriceIndex, lookupPrice, priceKeyForRow } from "./price-key";
import { isMirrorDream, priceLabel } from "./price-label";
import { defaultRegion } from "./region";
import { joinEligibleRows } from "./row-join";
import {
  emptyReason,
  nextOcrStatus,
  ocrStatus,
  runeReplyToShow,
  showFitBoxHint,
} from "./scan-status";
import {
  loadCombinationTable,
  loadRuneRatings,
  runesForRewardRow,
  trustedColumns,
  type GildedColumns,
  type CombinationTable,
  type RuneRatingsFile,
  type ResolvedRune,
} from "./rune-value";
import { resolvePreset } from "./rune-presets";
import ExpeditionRow from "./ExpeditionRow.vue";
import RunePopup from "./RunePopup.vue";
import { POINTED_RUNE, type PointedRune } from "./pointed-rune";
import { migrateRewardNames } from "./reward-names";
import { gildingUnread, migrateRuneDisplay } from "./rune-display";
import { followRegion, regionKey } from "./region-follow";

// Prices are searched in every poe.ninja category, not a curated list: which
// category holds a reward changes between leagues. The Sagas moved from
// Expedition to Ritual and showed "?" while the list left Ritual out (measured
// 2026-12-25, R44). Lookups are exact (price-key.ts), so unrelated categories
// are harmless.

// Declared up here only because the init/migration block below runs at setup
// time and reads it - the reasoning for the value, and the rest of the polling
// constants, live in the panel-detection section further down.
const DEFAULT_POLL_INTERVAL_MS = 3000;

const props = defineProps<{
  config: ExpeditionWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
// True while the overlay itself is focused - i.e. the user is interacting with
// the overlay UI rather than playing through it (see OverlayWindow.vue, which
// sets this from MAIN->OVERLAY::focus-change). Aliased to a top-level binding
// so the template gets automatic ref unwrapping.
const overlayActive = wm.active;
const pointedRune = shallowRef<PointedRune | null>(null);
provide(POINTED_RUNE, pointedRune);
watch(overlayActive, (active) => {
  if (!active) pointedRune.value = null;
});
const { t } = useI18nNs("expedition_check");
const { getFlatPriceEntries, queuePricesFetch, autoCurrency } = usePoeninja();

// Sits just right of the capture region, top edge aligned with it - re-applied
// whenever the region's VALUES change (a recalibration), so the results panel
// follows it. A config reload that leaves the values equal does not count. A manual
// drag afterward (via this widget's own move handles) simply overwrites `anchor`
// again and stands until the next real region change.
function positionRightOfRegion(region: {
  x: number;
  y: number;
  width: number;
}) {
  props.config.anchor = {
    pos: "tl",
    x: Math.min((region.x + region.width) * 100 + 1, 95),
    y: region.y * 100,
  };
}

// Only one copy: a newer one removes itself (the oldest keeps its calibration). The
// copy must then stay inert - no fresh-widget init, no host push, no polling and no
// listener work, since each copy would otherwise OCR on its own. Guarded at those
// points rather than by wrapping setup, so the hooks and template bindings below stay
// at the top level of the script exactly as before.
const isOnlyCopy = keepOneCopy(props.config, wm);

// A widget just added from the menu opens its settings, where the region box is
// (open-on-add.ts). Read here, before the init below clears wmFlags. nextTick,
// not onMounted: a second copy is removed on the next microtask and may never
// mount, yet must still open the older copy's settings.
const settingsOnAdd = settingsToOpenOnAdd(wm.widgets.value, props.config);
if (settingsOnAdd !== null) {
  nextTick(() => openWidgetSettings(wm, settingsOnAdd));
}

const freshlyCreated = isOnlyCopy && props.config.wmFlags[0] === "uninitialized";
if (freshlyCreated) {
  props.config.mode = "hotkey";
  props.config.hotkey = "Shift + M";
  props.config.region = defaultRegion();
  positionRightOfRegion(props.config.region);
  props.config.pollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
  props.config.showRawOcr = false;
  props.config.colorCodeValues = true;
  props.config.rewardNames = "hidden";
  props.config.trackRunes = false;
  props.config.runeDisplay = "gilded";
  props.config.continuousScan = false;
  wm.show(props.config.wmId);
}
// Backfill for a widget saved before these existed - strict undefined checks,
// not falsy, so an existing user's deliberate "off" is never overwritten.
if (props.config.colorCodeValues === undefined) {
  props.config.colorCodeValues = true;
}
// Unlike the backfills around them, these two also replace values older versions saved.
migrateRewardNames(props.config);
migrateRuneDisplay(props.config);
// Rune tracking defaults OFF, including for existing widgets: it is a new,
// second layer on top of pricing that already works, and an upgrade should not
// silently start doing extra per-frame image analysis for someone who never
// asked for it.
if (props.config.trackRunes === undefined) {
  props.config.trackRunes = false;
}
// Continuous watching defaults OFF, including for existing widgets, for the
// same reason rune tracking does: it makes the app do real, repeated work
// (a screenshot and an OCR subprocess per tick, forever) that the previous
// behaviour did not, and an upgrade must not start doing that for someone who
// never asked. Hotkey-driven scanning stays the default.
if (props.config.continuousScan === undefined) {
  props.config.continuousScan = false;
}
// `pollIntervalMs` existed in the config type from the start but nothing ever
// read it - the poll ran on a hardcoded constant. Now that it drives a timer
// that runs for the whole session, the stored 700 every existing widget was
// initialized with would mean a screenshot + OCR subprocess roughly every
// 0.7s forever, which is not what anyone chose: it was a dead default nobody
// could see or change. Migrate exactly that value (and unset) to the real
// one; any other value is a deliberate user choice and is left alone.
if (
  props.config.pollIntervalMs === undefined ||
  props.config.pollIntervalMs === 700
) {
  props.config.pollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
}
// No "invisible-on-blur" here (unlike e.g. Stopwatch, which this was originally
// modeled on): the whole point of this widget is to show scan results *during*
// normal play, i.e. exactly while the overlay is unfocused/click-through.
props.config.wmFlags = [];

// Dragged by a rune's name, the widget moves with the mouse: no mouseleave comes, and the box
// would stay at the old place.
watch(
  () => [props.config.anchor.x, props.config.anchor.y],
  () => (pointedRune.value = null),
);

// The scan hotkey is a GLOBAL shortcut, registered by main from the host config
// (see Config.ts's "expedition-check" branch, which turns this widget's hotkey
// and region into an "ocr-text" action). Main is only told about that config at
// app startup, on Save in settings, and when an add-once widget is turned off or on
// (OverlayWindow.vue). Creating a widget is none of these - so a freshly added widget's hotkey did nothing at all until the
// user happened to open its settings and save, which looked like the widget had
// failed to start.
//
// Pushing it here is the same fix WidgetStashSearch.vue already applies for the
// same reason, and it stays inside this widget rather than in the shared
// creation path, so the change remains local to the fork.
//
// Deferred to mounted + nextTick so the assignments above are in the config
// getConfigForHost() reads, and only for a new widget - at startup
// OverlayWindow.vue has already pushed the same thing.
if (freshlyCreated) {
  onMounted(() => {
    nextTick(() => {
      pushHostConfig();
    });
  });
}

// By value, not identity: every config-changed broadcast hands this widget a
// new but equal region object, which used to snap a dragged widget back (see
// region-follow.ts).
followRegion(() => props.config.region, positionRightOfRegion);

interface RawRow {
  text: string;
  /** fraction (0-1) of the capture region's height */
  y: number;
  /** fraction (0-1) of the capture region's height */
  height: number;
}

const rawRows = shallowRef<RawRow[]>([]);
// The recipe table: pricing names each row from it (price-key.ts), and the rune
// layer below reads a recipe's runes from it. Null until loaded.
const comboTable = shallowRef<CombinationTable | null>(null);

// --- Rune layer (independent of everything above) -------------------------
// Arrives on its own IPC event, at its own time, and may be absent entirely
// while the price rows above work perfectly well. Nothing in the pricing path
// reads any of this.

interface RuneCell {
  index: number;
  x: number;
  width: number;
  y: number;
  height: number;
  tier: "none" | "gold" | "purple" | "blue";
}

interface RuneRow {
  y: number;
  height: number;
  cells: RuneCell[];
}

interface RuneReply {
  pressTime: number;
  rows: RuneRow[];
  /** which rune slots are gilded, one answer for every row of the panel */
  gildedColumns: GildedColumns;
  diagnostic?: string;
}

// The rune reply on screen, null until there is one: "no reply yet" and "a reply with zero
// rows" differ, since only the latter can mean the region is too wide.
const runeReply = shallowRef<RuneReply | null>(null);
// The newest one, which may still wait for its text (runeReplyToShow).
let latestRuneReply: RuneReply | null = null;
// The press of the text reply that set rawRows.
const pricedPressTime = shallowRef<number | null>(null);

function pairRuneReply() {
  runeReply.value = runeReplyToShow(latestRuneReply, runeReply.value, pricedPressTime.value);
}

function clearRunes() {
  latestRuneReply = null;
  runeReply.value = null;
}
// OCR line count of the last non-confirming hotkey reply, to tell "no text"
// from "text but no reward rows".
const lastEmptyLineCount = shallowRef(0);
const runeRatings = shallowRef<RuneRatingsFile | null>(null);
// The selected preset's groups. Null, and nothing resolved, while the layer is off or the
// ratings are on their way. If they failed to load the file has no runes, and a preset of the
// player's own still works.
const runeVerdicts = computed(() =>
  props.config.trackRunes && runeRatings.value
    ? resolvePreset(AppConfig().runePresets, runeRatings.value)
    : null,
);

// Pricing needs the recipe table, so it is fetched whether or not rune tracking
// is on: one ~45KB file, no image work. Until it arrives, and if it fails, rows
// are priced by their parsed name alone.
let comboTableRequested = false;
function ensureComboTable() {
  if (comboTableRequested) return;
  comboTableRequested = true;
  loadCombinationTable()
    .then((t) => {
      // A failed fetch does not reject: rune-value.ts answers with an empty table.
      if (t.combinations.length === 0) throw new Error("empty recipe table");
      comboTable.value = t;
    })
    .catch((e) => {
      console.warn("[tonna-expedition] No recipe table - pricing rows by their parsed name.", e);
    });
}
// A duplicate removes itself and must fetch nothing.
if (isOnlyCopy) ensureComboTable();

// The ratings are fetched only if the user has the layer switched on. Re-checked
// on toggle rather than at startup.
let runeDataRequested = false;
function ensureRuneData() {
  if (runeDataRequested) return;
  runeDataRequested = true;
  ensureComboTable();
  loadRuneRatings().then((r) => {
    runeRatings.value = r;
  });
}
watch(
  () => props.config.trackRunes,
  (on) => {
    // A duplicate removes itself and must fetch nothing.
    if (on && isOnlyCopy) ensureRuneData();
    // Clear stale rune results the moment the layer is switched off, so the
    // display cannot keep showing hints derived from a scan that is no longer
    // running.
    else clearRunes();
  },
  { immediate: true },
);

// The rows container (template) is set to this exact height so each row's
// `top: Y%` (in rowStyle below) lines up with that row's actual position in the
// game panel - Y is a fraction of the *region's* height, and vh keeps that
// consistent with how Widget.vue's own anchor positioning already works (it's
// computed from window.innerWidth/innerHeight, not a CSS-relative ancestor).
const regionHeightVh = computed(() => `${(props.config.region?.height ?? 0) * 100}vh`);

function rowStyle(row: DisplayRow) {
  return {
    gridArea: "1 / 1",
    top: `calc(${row.y * 100}% + ${(row.height * 100) / 2}% )`,
    transform: "translateY(-50%)",
  };
}

// --- Panel detection and polling ------------------------------------------
//
// PoE2 exposes nothing that says "the Runeshape Combinations panel is open" -
// no API, no separate window, no client log line. The only evidence available
// is what is inside the capture region, so "open" has to be INFERRED from the
// scan this widget already runs for pricing. That is what panelSignal() below
// does, and it is the whole basis for the widget appearing and disappearing on
// its own.
//
// There are two scanning modes, and the difference is only WHEN the timer
// runs - the detection logic below is identical in both:
//
//   continuousScan off (default) - the timer starts when a hotkey scan finds
//     something and stops again once the panel is gone. The pre-existing
//     behaviour. Nothing is scanned while you are just playing.
//   continuousScan on (experimental) - the timer runs for the whole session,
//     because a timer that only starts once something has been found can never
//     be the thing that notices the panel OPENING. That is the only way the
//     widget can appear on its own, and it is also why the setting is off by
//     default: every tick is one game-window screenshot plus one Windows-OCR
//     call (which main services by spawning a PowerShell subprocess), forever.
//
// Either way the interval is the user's, which is why it is a setting.
// (DEFAULT_POLL_INTERVAL_MS itself is declared at the top of the script, where
// the config migration needs it.)
//
// Floor/ceiling applied at USE time, not on the stored value, so a hand-edited
// or future-changed config can never turn this into a screenshot-per-frame
// loop, and a typo'd huge number can't silently disable the widget.
const MIN_POLL_INTERVAL_MS = 1000;
const MAX_POLL_INTERVAL_MS = 30000;
const CLOSE_AFTER_EMPTY_POLLS = 2;

// While the panel is OPEN the timer does a different job, so it runs at a
// different rate - fixed, and much faster than the user's watch interval.
//
// The setting answers "how often should I look for the panel opening", which is
// the expensive question: it runs all session and every tick costs a screenshot
// and an OCR subprocess. Once the panel is open the question is "is it still
// there, and are the values current", which is asked perhaps a dozen times per
// encounter and needs to be answered promptly - results that outlive the panel
// by several seconds read as stale.
//
// Tying both to one number made raising the watch interval (the whole point of
// the setting) also make the display slower to clear, which is backwards. At
// 700ms and CLOSE_AFTER_EMPTY_POLLS=2 the widget clears about 1.5-2s after the
// panel goes, against a measured ~300ms OCR round trip, so requests never pile
// up.
const ACTIVE_POLL_INTERVAL_MS = 700;
/** How long a manual scan that found nothing stays acknowledged on screen. */
const SCAN_ACK_MS = 2000;

/** True while the Combinations panel is believed to be on screen. */
const panelOpen = shallowRef(false);
/** True briefly after a HOTKEY scan that found nothing - see the template. */
const showScanAck = shallowRef(false);

// The panel's own title is a positive "the panel is open" signal even though
// parseLine() deliberately rejects it as a reward *row*. Checking it separately
// is what lets "open, but nothing recognized yet" be told apart from "not
// open" - which is the entire distinction the placeholder now hangs on. It is
// only ever a bonus: a capture region cropped tight to the reward rows (the
// default one is) simply never sees the title, and detection falls back to the
// reward rows themselves, which is the common case.
const PANEL_TITLE = "runeshape";

/**
 * How strongly this scan says "the Combinations panel is open".
 *
 * "strong" - the panel's title, or a line carrying a reward row's own markers
 *            (an explicit "Nx" quantity, or the "Skill Level 20:"/"Support:"
 *            form). One qualifying line is enough; see looksLikeGemReward()
 *            for the measurement behind that.
 * "weak"   - something parsed as a row, but nothing that a reward row is
 *            recognisable BY. This is what stray world text looks like: a
 *            chest label or monster name sitting inside the capture region
 *            parses perfectly well as a nameless, priceless row.
 * "none"   - nothing parsed at all.
 *
 * The distinction exists because "weak" was being treated as proof the panel
 * was open. That put a spurious "?" row on screen just after closing the
 * panel, and - worse, because it also reset the close countdown - a label that
 * stayed in the region would have held the widget open, polling every 700ms,
 * indefinitely.
 */
function panelSignal(source: RawRow[]): "strong" | "weak" | "none" {
  let weak = false;
  for (const row of source) {
    // Checked first and separately: parseLine() deliberately rejects the title
    // as a reward row, but it is the most direct evidence there is.
    if (normalize(row.text).includes(PANEL_TITLE)) return "strong";
    const parsed = parseLine(row.text);
    if (!parsed) continue;
    if (parsed.explicitQuantity || looksLikeGemReward(row.text)) return "strong";
    weak = true;
  }
  return weak ? "weak" : "none";
}

function pollIntervalMs(): number {
  const configured = props.config.pollIntervalMs;
  if (typeof configured !== "number" || !Number.isFinite(configured)) {
    return DEFAULT_POLL_INTERVAL_MS;
  }
  return Math.min(Math.max(configured, MIN_POLL_INTERVAL_MS), MAX_POLL_INTERVAL_MS);
}

/** The rate the timer should run at right now - see ACTIVE_POLL_INTERVAL_MS. */
function currentIntervalMs(): number {
  return panelOpen.value ? ACTIVE_POLL_INTERVAL_MS : pollIntervalMs();
}

let pollTimer: ReturnType<typeof setInterval> | null = null;
let scanAckTimer: ReturnType<typeof setTimeout> | null = null;
let emptyPollCount = 0;
// When the poll we are waiting on was sent, or 0 if none is outstanding.
//
// Serves two purposes. It is how a poll's own reply is told from a hotkey
// press's (replies carry no request id) - used only for the acknowledgement
// message, so getting it wrong costs one short message, never a price. And it
// is the in-flight guard: at most ONE polled scan exists at a time.
//
// The guard matters because a scan is not cheap - a full game-window
// screenshot, a PNG written to temp, and a PowerShell subprocess - and the
// timer does not care whether the last one finished. The measured round trip
// is ~300ms against a 700ms active interval, so normally there is headroom;
// but under load (a 4K screenshot, antivirus inspecting the temp file, the
// game busy) a slow scan would have the next tick pile a SECOND subprocess on
// top, making the backlog worse exactly when the machine is least able to
// absorb it. Skipping the tick instead degrades to a slower refresh, which is
// the right way to lose.
let pollSentAt = 0;

// Long enough that it never trips on a merely slow scan, short enough that a
// stall is invisible in play. Main now replies with `error` on every failure,
// so this is only a guard for a reply that never comes (a crashed or hung
// main). Without it the guard would latch and polling would stop for good - a
// far worse failure than the occasional overlap it is there to prevent.
const POLL_TIMEOUT_MS = 5000;

function pollInFlight(): boolean {
  if (pollSentAt === 0) return false;
  if (Date.now() - pollSentAt > POLL_TIMEOUT_MS) {
    pollSentAt = 0;
    return false;
  }
  return true;
}

function requestScan() {
  if (!props.config.region) return;
  // Skip this tick rather than queue behind the outstanding scan. Only polling
  // is throttled: a hotkey press is handled entirely in main and never reaches
  // here, so a deliberate keypress always gets a scan.
  if (pollInFlight()) return;
  pollSentAt = Date.now();
  Host.sendEvent({
    name: "CLIENT->MAIN::request-ocr",
    payload: {
      target: "expedition-price",
      region: props.config.region,
      // Read fresh each poll, so toggling the setting takes effect on the
      // very next scan rather than needing the widget rebuilt.
      detectRunes: props.config.trackRunes === true,
    },
  });
}

function stopWatching() {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  // Any reply still in flight is for a scan nobody is waiting on now.
  pollSentAt = 0;
}

/** Whether the timer should be running right now, given mode and state. */
function shouldWatch(): boolean {
  if (!isOnlyCopy || !props.config.region) return false;
  // Continuous mode watches always; hotkey mode only watches while there is
  // something on screen to notice the disappearance of.
  return props.config.continuousScan === true || panelOpen.value;
}

function syncWatching(scanNow: boolean) {
  if (!shouldWatch()) {
    stopWatching();
    return;
  }
  stopWatching();
  // Scanning once immediately keeps the widget from being blind for a whole
  // interval after startup or a settings change. Skipped when re-syncing for a
  // reason that isn't a user action, so the timer isn't perpetually reset.
  if (scanNow) requestScan();
  // Re-read on every sync rather than captured once: syncWatching() is called
  // whenever the panel opens or closes, which is exactly when the rate changes.
  pollTimer = setInterval(requestScan, currentIntervalMs());
}

// Debounced because these values are bound live to settings inputs: the
// interval box updates the config on every keystroke, so typing "3000" would
// otherwise restart the timer four times and fire four immediate OCR scans on
// the way through "3", "30", "300". The region fields have the same shape.
const RESTART_DEBOUNCE_MS = 400;
let restartTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRestart() {
  if (restartTimer !== null) clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    restartTimer = null;
    syncWatching(true);
  }, RESTART_DEBOUNCE_MS);
}

watch(
  [
    // By value: an equal region from a config broadcast would otherwise restart
    // the timer and fire an immediate scan (syncWatching(true)) in continuous
    // mode, or while a panel is open.
    () => regionKey(props.config.region),
    () => props.config.pollIntervalMs,
    () => props.config.continuousScan,
  ],
  scheduleRestart,
);

// Not `immediate: true` on the watch above: startup should scan at once (in
// continuous mode) rather than after the debounce.
syncWatching(true);

function closePanel() {
  panelOpen.value = false;
  emptyPollCount = 0;
  rawRows.value = [];
  // The rune layer replies on its own event and is never cleared by the
  // pricing path, so without this a closed panel's last detection would sit
  // here waiting to be joined onto whatever text the NEXT panel produces.
  clearRunes();
  pricedPressTime.value = null;
  // In hotkey mode this is what stops the timer again: it only ran to notice
  // this moment. In continuous mode shouldWatch() keeps it running.
  syncWatching(false);
}

function flashScanAck() {
  showScanAck.value = true;
  if (scanAckTimer !== null) clearTimeout(scanAckTimer);
  scanAckTimer = setTimeout(() => {
    showScanAck.value = false;
    scanAckTimer = null;
  }, SCAN_ACK_MS);
}

onUnmounted(() => {
  // A reply still on its way would otherwise start the scan timer of a widget that is
  // gone, and keep it running for the rest of the session.
  ocrListener.abort();
  runesListener.abort();
  stopWatching();
  if (scanAckTimer !== null) clearTimeout(scanAckTimer);
  if (restartTimer !== null) clearTimeout(restartTimer);
});

interface DisplayRow {
  quantity: number;
  displayName: string;
  priceText: string;
  /** fraction (0-1) of the capture region's height - see rowStyle() */
  y: number;
  height: number;
  /** total (quantity-adjusted) value in the same unit the price feed's entries
   * use, null when unresolved - the ranking key for valueTier below, kept
   * separate from priceText since that's already formatted/currency-converted
   * for display and no longer comparable across rows. */
  totalValue: number | null;
  /** rank among this poll's *other resolved* rows - null when unresolved (a "?"
   * row is never colored regardless of this or the colorCodeValues setting).
   * See buildRows() for how ties are handled. */
  valueTier: "high" | "mid" | "low" | null;
  /** Every rune of the recipe the reward text names - empty when the rune layer
   * is off or the text does not resolve to one recipe. Names do not need a
   * detected strip, and gilding is the panel's (null while unknown).
   *
   * Gilding is a property of each rune (`carriesForward`), NOT a single "the
   * caged one" field: a row can carry more than one gilded rune. An earlier
   * version stored one here and silently dropped the rest. */
  runes: ResolvedRune[];
  runesUnread: boolean;
}

// Every line that parses as a plausible reward row (parseLine already rejects the
// panel title and anything too short/wordless to be real) is shown - at "?" if no
// price resolves, rather than silently dropped. That used to not be true: with the
// previous Tesseract-based engine, an unresolved line was disproportionately likely
// to be icon-glyph noise misread as text, so dropping it kept the display clean
// without much real loss. Windows OCR doesn't produce that kind of noise (validated
// against every real test capture - see EXPEDITION_CHECK.md), so an unresolved line
// now is far more likely to be a real reward with no price *data* available -
// several ordinary named skill/support gem rewards (e.g. "Skill Level 20: Conductive
// Runes", "Support: Concussive Runes") were confirmed to have no matching category
// anywhere in the price feed at all, not a matching bug. Surfacing "?" makes that
// visible instead of silently invisible, whether the cause is missing data or an
// actual bug - either way, seeing the row is strictly more useful than not.
//
// Which name a row is priced under, gem rows included, is priceKeyForRow's job
// (price-key.ts). It never guesses: a wrong price is worse than "?".
//
// The OCR engine (main/src/vision/WindowsOcr.ts) doesn't expose any per-word
// confidence score to filter on in the first place - worth knowing if it's ever
// tempting to add that back. It was tried with the previous Tesseract-based engine
// and rejected: real proper-noun words ("Uhtred's", "Gemcutter's") scored in the
// exact same low range as pure icon-glyph garbage, so confidence-based stripping
// collapsed distinct items like the five "X's Saga" recipes down to the same bare,
// ambiguous "Saga", risking a fuzzy-match onto the wrong one. Keeping every word
// of the line avoids that failure mode entirely.
function buildRows(sourceRows: RawRow[]): DisplayRow[] {
  const priceIndex = buildExactPriceIndex(getFlatPriceEntries());
  const out: DisplayRow[] = [];
  // Off means off: with trackRunes unset the join is not even computed.
  // Only lines that survive parseLine take part: a rejected line is never shown,
  // so it must not win a strip from a row that is.
  const parsedRows = sourceRows.map((r) => parseLine(r.text));
  const strips = props.config.trackRunes
    ? joinEligibleRows(
        sourceRows,
        runeReply.value?.rows ?? [],
        parsedRows.map((p) => p !== null),
      )
    : [];

  const columns =
    props.config.trackRunes && comboTable.value
      ? trustedColumns(
          comboTable.value,
          sourceRows.map((r, i) => ({ text: r.text, strip: strips[i] ?? null })),
          runeReply.value?.gildedColumns ?? [],
        )
      : [];

  for (const [i, raw] of sourceRows.entries()) {
    const parsed = parsedRows[i];
    if (!parsed) continue;

    // The raw text, not parsed.name: the recipe match needs the level and count.
    const entry = lookupPrice(
      priceKeyForRow(comboTable.value, raw.text),
      priceIndex,
    );

    let priceText = "?";
    let totalValue: number | null = null;
    if (entry) {
      totalValue = entry.primaryValue * parsed.quantity;
      priceText = formatPrice(entry.primaryValue, parsed.quantity);
    }
    const runes = runesForTextRow(raw, strips[i] ?? null, columns);
    out.push({
      quantity: parsed.quantity,
      displayName: parsed.label,
      priceText,
      y: raw.y,
      height: raw.height,
      totalValue,
      valueTier: null, // filled in below, once every row's totalValue is known
      runes,
      // Only once a reply is in: before that the runes are on their way, not unread.
      runesUnread:
        props.config.trackRunes && runeReply.value !== null && gildingUnread(runes, entry != null),
    });
  }

  assignValueTiers(out);
  return out;
}

// Which text line belongs to which rune row is decided by joinRows (row-join.ts),
// over ALL text lines at once because a strip may go to only one of them.
//
// Name-first: the recipe is picked from the row's RAW text (not `parsed.name`,
// which has lost what tells recipes apart)
// against the recipe table - see rune-identity.ts - so names show whenever the
// text resolves, strip or not. The strip, when joined, only adds its cell count
// as a tie-break; gilding comes from the panel's gilded columns. Off means off:
// runesForRewardRow returns before touching the table when trackRunes is unset.
function runesForTextRow(
  raw: RawRow,
  strip: RuneRow | null,
  columns: GildedColumns,
): ResolvedRune[] {
  return runesForRewardRow(
    props.config.trackRunes,
    comboTable.value,
    runeVerdicts.value,
    raw.text,
    strip,
    columns,
  );
}

// Ranks by total value among this poll's own resolved rows - relative, not an
// absolute currency cutoff, so it stays meaningful as the league's economy
// drifts over time without ever needing retuning, and it directly answers the
// actual decision under a timer: "which of these specific options is best,"
// not "is this above some number picked three leagues ago." The highest value
// is tiered "high" and the lowest "low" even when only one resolved row exists
// (or every resolved row ties) - "this is the best available" is still a true,
// non-misleading statement with only one option, so there's no separate
// "can't compare" state to design for.
function assignValueTiers(rows: DisplayRow[]): void {
  const values = rows
    .map((r) => r.totalValue)
    .filter((v): v is number => v !== null);
  if (values.length === 0) return;

  const max = Math.max(...values);
  const min = Math.min(...values);
  for (const row of rows) {
    if (row.totalValue === null) continue;
    row.valueTier = row.totalValue === max ? "high" : row.totalValue === min ? "low" : "mid";
  }
}

function formatPrice(primaryValueDivine: number, quantity: number): string {
  const currencyValue = autoCurrency(primaryValueDivine * quantity);
  return `${displayRounding(currencyValue.min, false, true)} ${currencyValue.currency}`;
}

const VALUE_TIER_CLASS: Record<"high" | "mid" | "low", string> = {
  high: "text-green-400",
  mid: "text-yellow-400",
  low: "text-red-400",
};

function priceColorClass(row: DisplayRow): string {
  // The joke dresses as a middling price, so it blends in.
  const tier = isMirrorDream(row) ? "mid" : row.valueTier;
  if (priceLabel(row) === "?") return "text-gray-500";
  if (props.config.colorCodeValues && tier) return VALUE_TIER_CLASS[tier];
  return "text-gray-100";
}

const ocrListener = Host.onEvent("MAIN->CLIENT::ocr-text", (e) => {
  if (!isOnlyCopy || e.target !== "expedition-price") return;
  // Expresses interest right when we're about to need fresh prices, matching how
  // other widgets (e.g. item-search) drive usePoeninja()'s lazy/throttled fetch.
  queuePricesFetch();
  // e.rows is only optional in the shared IPC type for the "heist-gems" target's
  // sake (it never sends one) - main always sends it for "expedition-price".
  const newRows = e.rows ?? e.paragraphs.map((text) => ({ text, y: 0, height: 0 }));

  // Whose reply is this - our poll's, or a hotkey press's? Main sends no
  // request id to match on, so an outstanding poll is the only available
  // answer, and it is used for exactly one thing: deciding whether to
  // acknowledge a fruitless MANUAL scan. Getting it wrong costs one 2-second
  // message, never a wrong price.
  //
  // Cleared unconditionally, and before the `skipped` return below: a hotkey
  // reply arriving while a poll is outstanding will clear the guard early, at
  // worst allowing one extra overlapping scan. Latching it would stop polling
  // altogether, so this errs in the direction that self-corrects.
  const fromPoll = pollSentAt !== 0;
  pollSentAt = 0;

  // Kept for the widget's error state and the settings panel. A skipped reply
  // leaves it alone (nextOcrStatus); a real reply replaces it.
  ocrStatus.value = nextOcrStatus(ocrStatus.value, e, Date.now());

  // A failed scan is not evidence the panel closed: leave panelOpen, rawRows and
  // emptyPollCount alone. Polling carries on (pollSentAt is already cleared), so
  // a persistent failure repeats the same message rather than flickering.
  if (e.error) return;

  // Main answered without looking (the game wasn't in the foreground). That is
  // NOT evidence the panel closed, so nothing here may change state - in
  // particular this must not count toward emptyPollCount. Opening the
  // overlay's own settings blurs the game, and treating that as "panel gone"
  // wiped the results the user had opened the settings to look at.
  if (e.skipped) return;

  const signal = panelSignal(newRows);

  // A manual scan is the user asserting "I am looking at the panel right now",
  // which is better evidence than anything in the pixels - so a hotkey press
  // opens on weak evidence too. That deliberately keeps the hotkey path
  // behaving exactly as it always has, even if OCR mangles every quantity
  // prefix on some panel this has never seen. Only the POLL has to be sceptical,
  // because only the poll fires when the user wasn't asking for anything.
  const confirmsPanel =
    signal === "strong" || (signal === "weak" && !fromPoll && !panelOpen.value);

  if (confirmsPanel) {
    emptyPollCount = 0;
    const wasOpen = panelOpen.value;
    panelOpen.value = true;
    rawRows.value = newRows;
    pricedPressTime.value = e.pressTime;
    pairRuneReply();
    // Real results supersede the acknowledgement immediately.
    showScanAck.value = false;
    // In hotkey mode the timer isn't running yet - this reply is what starts
    // it, so the display can clear itself once the panel closes. (No-op in
    // continuous mode, where it's already running.)
    if (!wasOpen) syncWatching(false);
    return;
  }

  // No confirmation - either nothing parsed, or only stray text did. Two in a
  // row (not one: a stray bad frame must not clear real results) means the
  // panel has most likely closed.
  //
  // rawRows is deliberately NOT updated here. During the grace period the
  // display holds its last good state instead of flickering, and - the reason
  // this matters in practice - world text that drifts into the capture region
  // as the panel closes never gets rendered as a "?" row on the way out.
  if (panelOpen.value) {
    if (++emptyPollCount >= CLOSE_AFTER_EMPTY_POLLS) closePanel();
    return;
  }

  // Panel already closed and still nothing there. Silence is right for a poll
  // (that's most of a play session), but a hotkey press the user just made
  // deserves an answer.
  if (!fromPoll) {
    // Count of OCR lines, not parsed rows: zero lines and "text but no reward
    // rows" need different advice (R32).
    lastEmptyLineCount.value = newRows.length;
    flashScanAck();
  }
});

const runesListener = Host.onEvent("MAIN->CLIENT::expedition-runes", (e) => {
  if (!isOnlyCopy || e.target !== "expedition-price") return;
  // A late reply arriving after the layer was switched off must not repopulate
  // the display - the request that produced it was already in flight.
  if (!props.config.trackRunes) return;
  latestRuneReply = e;
  pairRuneReply();
});

// Rebuilt from getFlatPriceEntries()'s current snapshot each time the rows are
// recomputed, rather than cached in its own computed - getFlatPriceEntries()
// reads a plain, non-reactive variable inside usePoeninja(), so a separately-cached
// index would have no reactive dependency to invalidate on and could get stuck on
// stale (or empty, pre-fetch) data forever. Building it here means it is rebuilt
// whenever the rows are recomputed: on a change to the OCR rows, the recipe
// table, the rune rows, the ratings, the selected preset or the settings. A price-feed refresh triggers
// it only through the exchange rate, once a row is priced. Cheap, one pass over the
// feed.
const rows = computed<DisplayRow[]>(() => buildRows(rawRows.value));
</script>
