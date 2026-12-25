<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div class="flex flex-col gap-5 p-2 max-w-xl text-sm">
    <SettingsSection :title="t(':section_setup')">
      <HotkeysGeneric :hotkeys="hotkeys" />

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="rounded bg-green-700 hover:bg-green-600 text-white px-3 py-0.5"
          @click="resetRegion"
        >
          {{ t(":reset_region") }}
        </button>
        <span class="text-gray-300 text-xs">{{ t(":region_hint") }}</span>
      </div>

      <!-- Green when it works, red when it failed, light grey before the first
           scan: the colour answers "is this set up right?" without reading. -->
      <div
        class="text-xs"
        :class="statusClass"
        style="overflow-wrap: anywhere"
      >
        ● {{ t(":" + statusLine.key, statusLine.arg === undefined ? [] : [statusLine.arg]) }}
      </div>

      <details class="text-xs text-gray-300">
        <summary class="cursor-pointer text-gray-300">{{ t(":region_details") }}</summary>
        <ul class="list-disc pl-4 mt-1 flex flex-col gap-0.5">
          <li>{{ t(":setup_tip_1") }}</li>
          <li>{{ t(":setup_tip_2") }}</li>
        </ul>
        <div class="grid grid-cols-4 gap-2 mt-2">
          <label class="flex flex-col text-xs text-gray-300">
            x
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              v-model.number="regionX"
              class="bg-gray-900 rounded px-1"
            />
          </label>
          <label class="flex flex-col text-xs text-gray-300">
            y
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              v-model.number="regionY"
              class="bg-gray-900 rounded px-1"
            />
          </label>
          <label class="flex flex-col text-xs text-gray-300">
            width
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              v-model.number="regionWidth"
              class="bg-gray-900 rounded px-1"
            />
          </label>
          <label class="flex flex-col text-xs text-gray-300">
            height
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              v-model.number="regionHeight"
              class="bg-gray-900 rounded px-1"
            />
          </label>
        </div>
      </details>
    </SettingsSection>

    <!-- Every option below is a card with a rendered example, drawn by
         ExpeditionRow, the component the widget itself uses - so a preview
         cannot drift from what appears in game. Only the data is fake.
         The names and colour cards carry no runes: those settings are about the
         price line alone. -->
    <SettingsSection :title="t(':section_display')">
      <div class="flex flex-col gap-1.5">
        <div class="font-medium">{{ t(":reward_names") }}</div>
        <PreviewPicker v-model="rewardNames" :options="nameOptions">
          <template #preview="{ value }">
            <!-- Full wraps here: the card is narrower than the widget would grow,
                 and a cut-off name would look exactly like Short. -->
            <div
              v-for="(sample, i) in PREVIEW_ROWS.slice(0, 2)"
              :key="i"
              class="widget-default-style px-2 py-1 overflow-hidden"
              :class="asNames(value) === 'full' ? 'whitespace-normal' : 'whitespace-nowrap'"
            >
              <ExpeditionRow
                :row="noRunes(sample.row)"
                mode="summary"
                :names="asNames(value)"
                :price-class="sample.priceClass"
              />
            </div>
          </template>
        </PreviewPicker>
      </div>

      <div class="flex flex-col gap-1.5">
        <div class="font-medium">{{ t(":price_colors") }}</div>
        <PreviewPicker v-model="colorCodeValues" :options="colorOptions">
          <template #preview="{ value }">
            <div
              v-for="(sample, i) in PREVIEW_ROWS"
              :key="i"
              class="widget-default-style px-2 py-1 whitespace-nowrap overflow-hidden"
            >
              <ExpeditionRow
                :row="noRunes(sample.row)"
                mode="summary"
                names="hidden"
                :price-class="value ? sample.priceClass : 'text-gray-100'"
              />
            </div>
          </template>
        </PreviewPicker>
      </div>
    </SettingsSection>

    <!-- Its own section rather than another checkbox among the display options:
         this one changes how much work the app does while you play, which is a
         different kind of decision. -->
    <SettingsSection :title="t(':section_scanning')">
      <UiCheckbox v-model="continuousScan">
        {{ t(":continuous_scan") }}
        <span
          class="ml-1 text-amber-400 text-xs border border-amber-500 rounded px-1 align-middle"
          >{{ t(":experimental") }}</span
        >
      </UiCheckbox>
      <div class="text-gray-300 text-xs pl-5">{{ t(":continuous_scan_notice") }}</div>

      <label class="flex items-center gap-2">
        <span>{{ t(":poll_interval") }}</span>
        <input
          type="number"
          step="0.5"
          min="1"
          max="30"
          v-model.number="pollIntervalSeconds"
          class="bg-gray-900 rounded px-1 w-20"
        />
        <span>{{ t(":seconds") }}</span>
      </label>
    </SettingsSection>

    <!-- The rune layer is its own section, not another checkbox above: it is a
         separate feature that happens to share this capture, and the settings
         should say so. Off leaves the price checking exactly as it was. -->
    <SettingsSection :title="t(':section_runes')" :experimental="t(':experimental')">
      <UiCheckbox v-model="trackRunes">{{ t(":track_runes") }}</UiCheckbox>
      <div class="text-gray-300 text-xs pl-5">{{ t(":track_runes_notice") }}</div>

      <template v-if="trackRunes">
        <div class="font-medium mt-1">{{ t(":rune_display") }}</div>
        <PreviewPicker v-model="runeDisplay" :options="runeOptions" :columns="1">
          <template #preview="{ value }">
            <div
              v-for="(sample, i) in PREVIEW_ROWS.slice(0, 2)"
              :key="i"
              class="widget-default-style px-2 py-1 whitespace-nowrap overflow-hidden"
            >
              <ExpeditionRow
                :row="sample.row"
                :mode="asMode(value)"
                :names="rewardNames"
                :price-class="sample.priceClass"
              />
            </div>
          </template>
        </PreviewPicker>

        <div class="text-xs text-gray-300 flex flex-wrap gap-x-4 gap-y-1">
          <span v-for="item in legend" :key="item.label">
            <span :class="item.rune ? markerClass(item.rune) : ''">{{ item.rune ? markerText(item.rune) : "" }}</span>
            {{ item.label }}
          </span>
        </div>
      </template>
    </SettingsSection>

    <!-- Collapsed: these are for diagnosing a misread, not for setting up. -->
    <details class="border-t border-gray-600 pt-4">
      <summary class="text-base font-semibold text-white cursor-pointer">
        {{ t(":section_troubleshooting") }}
      </summary>
      <div class="flex flex-col gap-2 mt-2">
        <UiCheckbox v-model="showRawOcr">{{ t(":show_raw_ocr") }}</UiCheckbox>
        <div class="text-gray-300 text-xs">{{ t(":rune_ratings_notice") }}</div>
      </div>
    </details>
  </div>

  <!-- Teleported to <body>: needs to sit over the actual game, not inside the
       settings dialog's own layout. Bound to `configWidget.region` (the settings
       clone), the same object "Save" commits - so dragging and Save can never race
       each other the way they would if this wrote to the live widget directly. -->
  <!-- Only while the overlay is active. Escape deactivates the overlay, but
       this settings window is "invisible-on-blur": OverlayWindow.vue hides it
       with v-show and leaves it mounted, and this Teleport sits outside that
       element - so the green box stayed over the game after leaving edit mode. -->
  <Teleport to="body">
    <div
      v-if="overlayActive"
      class="fixed cursor-move"
      style="z-index: 9999; border: 2px solid #22c55e"
      :style="regionPreviewStyle"
      @mousedown="startDrag('move', $event)"
    >
      <div
        class="absolute inset-x-0 top-0 text-center text-xs text-green-400 bg-black/60 py-0.5"
      >
        {{ regionLabel }}
      </div>
      <div
        v-for="corner in corners"
        :key="corner.mode"
        class="absolute w-3 h-3 bg-green-400 border border-black"
        :class="corner.cursor"
        :style="corner.style"
        @mousedown.stop="startDrag(corner.mode, $event)"
      ></div>
    </div>
  </Teleport>
</template>

<script lang="ts">
export default {
  name: "expedition_check.name",
};
</script>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from "vue";
import { createSettingsHider } from "./settings-hider";
import type { WidgetManager } from "../overlay/interfaces";
import { useI18nNs } from "@/web/i18n";
import {
  configProp,
  configModelValue,
  _configModelValue,
} from "../settings/utils.js";
import type { ExpeditionWidget } from "@/web/overlay/widgets";
import { DEFAULT_REGION } from "./region";
import { ocrStatus, ocrStatusLine } from "./scan-status";

import HotkeysGeneric, { HotkeySchema } from "../settings/HotkeysGeneric.vue";
import UiCheckbox from "../ui/UiCheckbox.vue";
import ExpeditionRow from "./ExpeditionRow.vue";
import SettingsSection from "./SettingsSection.vue";
import PreviewPicker from "./PreviewPicker.vue";
import { PREVIEW_ROWS } from "./settings-preview";
import { markerClass, markerText } from "./rune-display";
import type { ExpeditionRowData, RuneDisplayMode } from "./rune-display";
import type { RewardNames } from "./reward-names";

const props = defineProps(configProp<ExpeditionWidget>());

const wm = inject<WidgetManager>("wm")!;
// Same alias as WidgetExpedition.vue: top-level binding so the template unwraps it.
const overlayActive = wm.active;

// While a box drag/resize is in progress the settings window is hidden, so the
// box can be placed over the game without the dialog covering it (the box is
// z-index 9999, above settings, so it can always be grabbed again). OverlayWindow
// renders each widget with id `widget-<wmId>`; the settings widget is the one
// with wmType "settings".
const settingsHider = createSettingsHider(() => {
  const settings = wm.widgets.value.find((w) => w.wmType === "settings");
  return settings ? document.getElementById(`widget-${settings.wmId}`) : null;
});
// Restore on every way out, not only mouseup: Escape mid-drag, or this tab being
// closed, would otherwise leave the settings window invisible for good.
watch(overlayActive, (active) => {
  if (!active) settingsHider.restore();
});
onBeforeUnmount(() => settingsHider.restore());
const { t } = useI18nNs("expedition_check");
const statusLine = computed(() => ocrStatusLine(ocrStatus.value));
const statusClass = computed(() =>
  statusLine.value.key === "ocr_status_failed"
    ? "text-red-400"
    : statusLine.value.key === "ocr_status_ok"
      ? "text-green-400"
      : "text-gray-300",
);

// Every widget instance gets a real region at creation time (see WidgetExpedition.vue's
// "uninitialized" init), so this should never actually be null here - the fallback is
// just defensive (e.g. a hand-edited config file).
if (!props.configWidget.region) {
  props.configWidget.region = { ...DEFAULT_REGION };
}

const hotkeys = computed<HotkeySchema[]>(() => [
  {
    translationKey: "expedition_check.scan_key",
    config: _configModelValue(props.configWidget, "hotkey"),
  },
]);

function regionField(key: "x" | "y" | "width" | "height") {
  return computed<number>({
    get() {
      return props.configWidget.region![key];
    },
    set(value) {
      props.configWidget.region = { ...props.configWidget.region!, [key]: value };
    },
  });
}

const regionX = regionField("x");
const regionY = regionField("y");
const regionWidth = regionField("width");
const regionHeight = regionField("height");

// Seconds in the UI, milliseconds in the config - "3000" in a box labelled
// "scan every" invites reading it as seconds and setting a 50-minute interval.
// The widget clamps whatever lands here to its own sane range at use time, so
// this only has to be reasonable, not defensive.
const pollIntervalSeconds = computed<number>({
  get() {
    return (props.configWidget.pollIntervalMs ?? 3000) / 1000;
  },
  set(value) {
    if (!Number.isFinite(value)) return;
    props.configWidget.pollIntervalMs = Math.round(value * 1000);
  },
});

const continuousScan = configModelValue(() => props.configWidget, "continuousScan");
const showRawOcr = configModelValue(() => props.configWidget, "showRawOcr");
const colorCodeValues = configModelValue(() => props.configWidget, "colorCodeValues");
const rewardNames = configModelValue(() => props.configWidget, "rewardNames");
const trackRunes = configModelValue(() => props.configWidget, "trackRunes");
const runeDisplay = configModelValue(() => props.configWidget, "runeDisplay");

// The sample rows live in settings-preview.ts. The names and colour cards are
// about the price line only, so they show the rows without runes.
const noRunes = (row: ExpeditionRowData): ExpeditionRowData => ({ ...row, runes: [] });

// PreviewPicker hands its slot a plain string | boolean; narrow it here rather
// than casting inside the template.
const asNames = (v: string | boolean) => v as RewardNames;
const asMode = (v: string | boolean) => v as RuneDisplayMode;

const nameOptions = computed(() => [
  { value: "hidden", label: t(":reward_names_hidden"), sub: t(":reward_names_hidden_sub") },
  { value: "short", label: t(":reward_names_short"), sub: t(":reward_names_short_sub") },
  { value: "full", label: t(":reward_names_full"), sub: t(":reward_names_full_sub") },
]);
const colorOptions = computed(() => [
  { value: true, label: t(":colors_rank"), sub: t(":colors_rank_sub") },
  { value: false, label: t(":colors_plain"), sub: t(":colors_plain_sub") },
]);
const runeOptions = computed(() => [
  { value: "summary", label: t(":rune_display_summary"), sub: t(":rune_display_summary_sub") },
  { value: "caged", label: t(":rune_display_caged"), sub: t(":rune_display_caged_sub") },
  { value: "all", label: t(":rune_display_all"), sub: t(":rune_display_all_sub") },
]);

// The marker legend is drawn with the real marker classes, from the sample
// runes, so it cannot disagree with the rows above it.
const sampleRunes = PREVIEW_ROWS.flatMap((s) => s.row.runes);
const legend = computed(() => [
  {
    label: t(":legend_great"),
    rune: sampleRunes.find((r) => r.rating === "great" && r.carriesForward),
  },
  {
    label: t(":legend_trap"),
    rune: sampleRunes.find((r) => r.rating === "trap" && r.carriesForward),
  },
  {
    label: t(":legend_dim"),
    rune: sampleRunes.find((r) => r.rating === "great" && !r.carriesForward),
  },
]);

// Back to the default box rather than a "place" step: the green box is already
// on screen while this tab is open, so what is missing is a way back from a
// bad drag.
function resetRegion() {
  props.configWidget.region = { ...DEFAULT_REGION };
}

// Percentages resolve against the fixed-positioned element's viewport directly, so no
// pixel math against window.innerWidth/innerHeight is needed here.
const regionPreviewStyle = computed(() => {
  const region = props.configWidget.region!;
  return {
    left: `${region.x * 100}%`,
    top: `${region.y * 100}%`,
    width: `${region.width * 100}%`,
    height: `${region.height * 100}%`,
    // The 9999px-spread box-shadow trick dims everything outside the box - genuinely
    // useful while dragging (makes the boundary obvious against the game), but
    // darkening the whole screen for as long as this settings tab merely happens to
    // be open (e.g. while looking at an unrelated checkbox) was the actual
    // complaint. Only apply it during an active drag; the green border below is
    // always visible on its own, so the box's position stays checkable at a glance
    // either way.
    boxShadow: isDragging.value ? "0 0 0 9999px rgba(0, 0, 0, 0.45)" : "none",
  };
});

const regionLabel = computed(() => {
  const r = props.configWidget.region!;
  return `x:${r.x.toFixed(2)} y:${r.y.toFixed(2)} w:${r.width.toFixed(2)} h:${r.height.toFixed(2)}`;
});

type DragMode = "move" | "resize-tl" | "resize-tr" | "resize-bl" | "resize-br";

const corners: Array<{
  mode: DragMode;
  cursor: string;
  style: Record<string, string>;
}> = [
  { mode: "resize-tl", cursor: "cursor-nwse-resize", style: { left: "-6px", top: "-6px" } },
  { mode: "resize-tr", cursor: "cursor-nesw-resize", style: { right: "-6px", top: "-6px" } },
  { mode: "resize-bl", cursor: "cursor-nesw-resize", style: { left: "-6px", bottom: "-6px" } },
  { mode: "resize-br", cursor: "cursor-nwse-resize", style: { right: "-6px", bottom: "-6px" } },
];

const MIN_REGION_SIZE = 0.02;

// The dim-everything-else spotlight (see regionPreviewStyle) is only useful
// while actively dragging the box - it needs to stay visible (so the box's
// position is still checkable at a glance) for as long as this settings tab is
// open, but darkening the entire game behind it the whole time, even just to
// glance at an unrelated checkbox, was the actual complaint.
const isDragging = ref(false);

function startDrag(mode: DragMode, e: MouseEvent) {
  const region = props.configWidget.region;
  if (!region) return;
  e.preventDefault();
  isDragging.value = true;
  settingsHider.hide();

  const startClientX = e.clientX;
  const startClientY = e.clientY;
  const startRegion = { ...region };

  function onMove(ev: MouseEvent) {
    const dx = (ev.clientX - startClientX) / window.innerWidth;
    const dy = (ev.clientY - startClientY) / window.innerHeight;

    let { x, y, width, height } = startRegion;

    if (mode === "move") {
      x = startRegion.x + dx;
      y = startRegion.y + dy;
    } else {
      if (mode === "resize-tl" || mode === "resize-bl") {
        x = startRegion.x + dx;
        width = startRegion.width - dx;
      } else {
        width = startRegion.width + dx;
      }
      if (mode === "resize-tl" || mode === "resize-tr") {
        y = startRegion.y + dy;
        height = startRegion.height - dy;
      } else {
        height = startRegion.height + dy;
      }
    }

    width = Math.min(Math.max(width, MIN_REGION_SIZE), 1);
    height = Math.min(Math.max(height, MIN_REGION_SIZE), 1);
    x = Math.min(Math.max(x, 0), 1 - width);
    y = Math.min(Math.max(y, 0), 1 - height);

    props.configWidget.region = { x, y, width, height };
  }

  function onUp() {
    isDragging.value = false;
    settingsHider.restore();
    document.removeEventListener("mousemove", onMove);
    document.removeEventListener("mouseup", onUp);
  }

  document.addEventListener("mousemove", onMove);
  document.addEventListener("mouseup", onUp);
}
</script>
