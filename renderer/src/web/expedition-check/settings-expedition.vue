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
        <RegionGuide class="mt-2 max-w-sm" />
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

    <!-- One question the player has per setting, answered by a picture: every option is a
         card with a rendered example, drawn by ExpeditionRow, the component the widget
         itself uses. The names and price cards show those two alone, as they work without
         rune tracking; the rune cards follow both, so each shows the whole row. -->
    <SettingsSection :title="t(':section_display')">
      <div class="flex flex-col gap-1.5">
        <div class="font-medium">{{ t(":ask_names") }}</div>
        <PreviewPicker v-model="rewardNames" :options="nameOptions">
          <template #preview="{ value }">
            <div
              v-for="(sample, i) in NAME_PREVIEW_ROWS"
              :key="i"
              class="widget-default-style px-2 py-1 overflow-hidden"
            >
              <ExpeditionRow
                :row="sample.row"
                :mode="null"
                :names="asNames(value)"
                :price-class="sample.priceClass"
              />
            </div>
          </template>
        </PreviewPicker>
      </div>

      <div class="flex flex-col gap-1.5">
        <div class="font-medium">{{ t(":ask_price") }}</div>
        <PreviewPicker v-model="colorCodeValues" :options="colorOptions">
          <template #preview="{ value }">
            <div
              v-for="(sample, i) in PREVIEW_ROWS"
              :key="i"
              class="widget-default-style px-2 py-1 overflow-hidden"
            >
              <ExpeditionRow
                :row="sample.row"
                :mode="null"
                names="hidden"
                :price-class="value ? sample.priceClass : 'text-gray-100'"
              />
            </div>
          </template>
        </PreviewPicker>
      </div>
    </SettingsSection>

    <SettingsSection :title="t(':section_runes')" :experimental="t(':experimental')">
      <div class="flex flex-col gap-1.5">
        <div v-if="runeChoice !== 'off'" class="text-yellow-400">{{ t(":runes_fit") }}</div>
        <div class="font-medium">{{ t(":ask_runes") }}</div>
        <div class="text-xs text-gray-300">{{ t(":runes_rule") }}</div>
        <!-- The same rule as a picture: how far each kind of rune reaches in the chain. -->
        <div class="grid grid-cols-4 gap-1 text-xs text-center text-gray-300 mb-1">
          <span>{{ t(":chain_this") }}</span>
          <span>{{ t(":chain_next") }}</span>
          <span>{{ t(":chain_next") }}</span>
          <span>{{ t(":chain_last") }}</span>
          <span class="col-span-4 text-left rounded px-2 border-2 border-yellow-500 text-yellow-200">{{
            t(":chain_gold")
          }}</span>
          <span class="text-left rounded px-2 border border-gray-600">{{ t(":chain_plain") }}</span>
        </div>
        <PreviewPicker v-model="runeChoice" :options="runeOptions" :columns="1">
          <template #preview="{ value }">
            <div
              v-for="(sample, i) in value === 'off' ? PREVIEW_ROWS.slice(0, 1) : PREVIEW_ROWS"
              :key="i"
              class="widget-default-style px-2 py-1 overflow-hidden"
            >
              <ExpeditionRow
                :row="sample.row"
                :mode="asMode(value)"
                :names="rewardNames"
                :price-class="colorCodeValues ? sample.priceClass : 'text-gray-100'"
              />
            </div>
          </template>
        </PreviewPicker>

        <template v-if="runeChoice !== 'off'">
          <div
            class="grid gap-x-4 gap-y-1 text-xs text-gray-300 items-baseline mt-1"
            style="grid-template-columns: auto 1fr"
          >
            <template v-for="item in RUNE_LEGEND" :key="item.key">
              <span class="flex gap-x-2">
                <span v-for="rune in item.runes" :key="rune.index" :class="runeClass(rune)">{{ rune.runeId }}</span>
                <span v-if="!item.runes.length" class="text-gray-500">{{ t(":runes_unread") }}</span>
              </span>
              <span>{{ t(":" + item.key) }}</span>
            </template>
          </div>
          <div class="text-xs text-gray-300">{{ t(":rune_ratings_notice") }}</div>
        </template>
      </div>
    </SettingsSection>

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

    <!-- Collapsed: these are for diagnosing a misread, not for setting up. -->
    <details class="border-t border-gray-600 pt-4">
      <summary class="text-base font-semibold text-white cursor-pointer">
        {{ t(":section_troubleshooting") }}
      </summary>
      <div class="flex flex-col gap-2 mt-2">
        <UiCheckbox v-model="showRawOcr">{{ t(":show_raw_ocr") }}</UiCheckbox>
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
        class="absolute inset-x-0 bottom-0 text-center text-sm text-green-400 bg-black/70 py-0.5"
      >
        {{ t(":fit_label") }}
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
    <!-- Only while dragging: the settings window is hidden then, so there is room for it. -->
    <div
      v-if="overlayActive && isDragging"
      class="fixed pointer-events-none rounded border-2 border-green-500 bg-gray-900 p-4 text-base text-gray-100"
      style="z-index: 10000; width: 30rem"
      :style="guidePosition(configWidget.region!)"
    >
      <div class="text-2xl font-semibold mb-3">{{ t(":fit_title") }}</div>
      <RegionGuide />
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
import { DEFAULT_REGION, guidePosition } from "./region";
import { ocrStatus, ocrStatusLine } from "./scan-status";

import HotkeysGeneric, { HotkeySchema } from "../settings/HotkeysGeneric.vue";
import UiCheckbox from "../ui/UiCheckbox.vue";
import ExpeditionRow from "./ExpeditionRow.vue";
import SettingsSection from "./SettingsSection.vue";
import PreviewPicker from "./PreviewPicker.vue";
import RegionGuide from "./RegionGuide.vue";
import { NAME_PREVIEW_ROWS, PREVIEW_ROWS, RUNE_LEGEND } from "./settings-preview";
import { runeClass, type RuneDisplayMode } from "./rune-display";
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

// One choice in the UI, two fields in the config: trackRunes also decides whether any
// detection work is requested at all, so "no runes" must switch that off, not just hide them.
const runeChoice = computed<"off" | RuneDisplayMode>({
  get: () => (props.configWidget.trackRunes ? props.configWidget.runeDisplay : "off"),
  set(value) {
    props.configWidget.trackRunes = value !== "off";
    if (value !== "off") props.configWidget.runeDisplay = value;
  },
});

// PreviewPicker hands its slot a plain string | boolean; narrow it here rather
// than casting inside the template.
const asNames = (v: string | boolean) => v as RewardNames;
const asMode = (v: string | boolean) => (v === "off" ? null : (v as RuneDisplayMode));

const nameOptions = computed(() => [
  { value: "hidden", label: t(":names_hidden") },
  { value: "shown", label: t(":names_shown"), sub: t(":names_shown_sub") },
]);
const colorOptions = computed(() => [
  { value: true, label: t(":colors_rank"), sub: t(":colors_rank_sub") },
  { value: false, label: t(":colors_plain") },
]);
const runeOptions = computed(() => [
  { value: "off", label: t(":runes_off") },
  { value: "gilded", label: t(":runes_gilded") },
  { value: "all", label: t(":runes_all"), sub: t(":runes_all_sub") },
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
