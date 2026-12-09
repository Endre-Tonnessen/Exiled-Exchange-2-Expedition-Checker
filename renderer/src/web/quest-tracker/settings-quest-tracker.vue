<!--
  Settings page of the quest tracker widget: default view, filters, hotkeys, and the
  per-character Reset / Forget / Restore list.
  Origin: written for this fork (PHASE_3_WIDGET plan, Task 7), laid out like
  expedition-check/settings-expedition.vue.
  Read notes/quest-tracker/SOURCES.md before updating.
-->
<template>
  <div class="flex flex-col gap-4 p-2 max-w-md">
    <HotkeysGeneric :hotkeys="hotkeys" />

    <!-- The same value as Settings > General (`config.clientLog`), not a second setting. -->
    <div class="flex flex-col gap-1">
      <div class="text-xs text-gray-500">{{ t("settings.poe_log_file") }}</div>
      <input
        v-model.trim="clientLog"
        class="rounded bg-gray-900 px-1 block w-full font-sans text-sm"
        placeholder="E:\Games\SteamLibrary\steamapps\common\Path of Exile 2\logs"
      />
      <div class="text-gray-500 text-xs">{{ t(":log_path_help") }}</div>
    </div>

    <div class="flex flex-col gap-1">
      <div class="text-xs text-gray-500">{{ t(":default_view") }}</div>
      <div class="flex gap-3">
        <label v-for="v in views" :key="v.id" class="flex items-center gap-1 text-sm">
          <input type="radio" :value="v.id" v-model="defaultView" />
          {{ t(v.label) }}
        </label>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <UiCheckbox v-model="showOptional">{{ t(":show_optional") }}</UiCheckbox>
      <UiCheckbox v-model="showLeague">{{ t(":show_league") }}</UiCheckbox>
      <UiCheckbox v-model="collapseFinished">{{ t(":collapse_finished") }}</UiCheckbox>
      <UiCheckbox v-model="alwaysShow">{{ t(":always_show") }}</UiCheckbox>
      <UiCheckbox v-model="dev">{{ t(":dev_mode") }}</UiCheckbox>
    </div>

    <!-- Edits to ticks land on Save like every other setting: the widget watches
         `overrides` and reloads when they differ from its own last save. -->
    <div class="border-t border-gray-700 pt-3 flex flex-col gap-2">
      <div class="text-xs text-gray-500">{{ t(":characters") }}</div>
      <div v-if="active.length === 0" class="text-gray-500 text-xs">
        {{ t(":no_characters") }}
      </div>
      <div v-for="name in active" :key="name" class="flex items-center gap-2 text-sm">
        <span class="grow truncate">{{ name }}</span>
        <button class="btn" @click="resetTicks(configWidget, name)">
          {{ t(":reset_ticks") }}
        </button>
        <button class="btn" @click="forgetCharacter(configWidget, name)">
          {{ t(":forget") }}
        </button>
      </div>
      <div class="text-gray-500 text-xs">{{ t(":characters_notice") }}</div>
    </div>

    <div v-if="configWidget.forgotten.length" class="flex flex-col gap-2">
      <div class="text-xs text-gray-500">{{ t(":forgotten") }}</div>
      <div
        v-for="name in configWidget.forgotten"
        :key="name"
        class="flex items-center gap-2 text-sm"
      >
        <span class="grow truncate">{{ name }}</span>
        <button class="btn" @click="restoreCharacter(configWidget, name)">
          {{ t(":restore") }}
        </button>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: "quest_tracker.name",
};
</script>

<script setup lang="ts">
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import {
  configProp,
  configModelValue,
  _configModelValue,
} from "../settings/utils.js";
import HotkeysGeneric, { HotkeySchema } from "../settings/HotkeysGeneric.vue";
import UiCheckbox from "../ui/UiCheckbox.vue";
import type { QuestTrackerWidget } from "./widget";
import { fillDefaults } from "./widget";
import {
  activeCharacters,
  forgetCharacter,
  resetTicks,
  restoreCharacter,
} from "./settings-edit";

const props = defineProps(configProp<QuestTrackerWidget>());
const { t } = useI18nNs("quest_tracker");

// The settings clone can predate fields added later (hand-edited or older config), and
// the list below reads `known` / `forgotten` directly.
fillDefaults(props.configWidget);

const views = [
  { id: "compact", label: ":view_compact" },
  { id: "buffs", label: ":view_buffs" },
  { id: "guide", label: ":view_guide" },
] as const;

const hotkeys = computed<HotkeySchema[]>(() => [
  {
    translationKey: "quest_tracker.cycle_view_key",
    config: _configModelValue(props.configWidget, "cycleViewKey"),
  },
  {
    translationKey: "quest_tracker.tick_next_key",
    config: _configModelValue(props.configWidget, "tickNextKey"),
  },
]);

const clientLog = configModelValue(() => props.config, "clientLog");
const defaultView = configModelValue(() => props.configWidget, "defaultView");
const showOptional = configModelValue(() => props.configWidget, "showOptional");
const showLeague = configModelValue(() => props.configWidget, "showLeague");
const collapseFinished = configModelValue(() => props.configWidget, "collapseFinished");
const alwaysShow = configModelValue(() => props.configWidget, "alwaysShow");
const dev = configModelValue(() => props.configWidget, "dev");

const active = computed(() => activeCharacters(props.configWidget));
</script>
