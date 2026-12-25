<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<!--
  Settings page of the quest tracker widget: log path, collapse, dev mode, and the
  per-character Reset / Forget / Restore list.
  Origin: written for this fork (quest tracker Phase 3), laid out like
  expedition-check/settings-expedition.vue.
  Read notes/quest-tracker/SOURCES.md before updating.
-->
<template>
  <div class="flex flex-col gap-4 p-2 max-w-md">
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

    <div class="flex flex-col gap-2">
      <UiCheckbox v-model="collapseFinished">{{ t(":collapse_finished") }}</UiCheckbox>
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
import { configProp, configModelValue } from "../settings/utils.js";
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

const clientLog = configModelValue(() => props.config, "clientLog");
const collapseFinished = configModelValue(() => props.configWidget, "collapseFinished");
const dev = configModelValue(() => props.configWidget, "dev");

const active = computed(() => activeCharacters(props.configWidget));
</script>
