<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div>
    <div class="flex items-center gap-2 px-2 py-1 bg-gray-800">
      <span
        v-if="view.header.unsure"
        class="text-yellow-300"
        :title="t(':unsure')"
        >?</span
      >
      <select
        v-if="view.characters.length"
        class="bg-gray-700 rounded px-1 font-semibold"
        :value="view.character"
        @change="emit('select', ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="c in view.characters" :key="c.name" :value="c.name">
          {{ c.name }}{{ c.active ? " " + t(":playing") : ""
          }}{{ c.pinned ? " 📌" : "" }}
        </option>
      </select>
      <span v-else class="text-gray-400">{{ t(":no_character") }}</span>
      <button
        v-if="view.character"
        class="px-1 rounded"
        :class="view.header.pinned ? 'text-yellow-300' : 'text-gray-500'"
        :title="t(':pin')"
        @click="emit('pin', view.header.pinned ? null : view.character)"
      >
        📌
      </button>
      <span v-if="view.header.cls" class="text-gray-400">{{
        view.header.cls
      }}</span>
      <template v-if="view.header.act || view.header.zone">
        <span class="text-gray-500">·</span>
        <span>{{
          [view.header.act, view.header.zone].filter(Boolean).join(" · ")
        }}</span>
      </template>
      <span v-if="view.header.level != null" class="ml-auto">
        {{ t(":level") }}
        <span
          :class="view.header.underLevel ? 'text-red-400 font-semibold' : ''"
          >{{ view.header.level }}</span
        >
        <span
          v-if="view.header.underLevel && view.header.zoneLevel != null"
          class="text-gray-500 text-xs"
        >
          {{ t(":zone_level", [view.header.zoneLevel]) }}</span
        >
      </span>
      <!-- Only while there is a hand action to take back (log-derived state is never undone). -->
      <button
        v-if="undoTitle"
        class="px-1 rounded text-gray-300 hover:bg-gray-700"
        :class="view.header.level == null ? 'ml-auto' : ''"
        :title="undoTitle"
        @click="emit('undo')"
      >
        ↶
      </button>
    </div>
    <div
      v-if="view.banner"
      class="px-2 py-1 bg-yellow-900/50 border-b border-yellow-700 text-xs"
    >
      {{ t(":banner", [view.banner.log, view.banner.data]) }}
    </div>
  </div>
</template>

<script setup lang="ts">
// Header of the quest tracker: character picker with pin, class, place, level against
// the zone's level, undo, and the log/data version banner.
// Origin: written for this fork (quest tracker Phase 3); layout ported from the spike mockup.
// Read notes/quest-tracker/SOURCES.md before updating.
import { useI18nNs } from "@/web/i18n";
import type { QuestView } from "../view/types";

// `undoTitle` is the finished tooltip, null when the undo stack is empty.
defineProps<{ view: QuestView; undoTitle: string | null }>();
const emit = defineEmits<{
  // Call signatures: Vue 3.2 does not read the named-tuple form.
  (e: "select", name: string): void;
  (e: "pin", name: string | null): void;
  (e: "undo"): void;
}>();
const { t } = useI18nNs("quest_tracker");
</script>
