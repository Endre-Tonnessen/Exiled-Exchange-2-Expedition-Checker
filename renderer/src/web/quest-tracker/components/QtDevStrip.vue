<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div class="mt-1 bg-purple-950 border-t border-purple-800 text-xs">
    <div class="px-2 py-1 flex items-center gap-2">
      <span class="text-purple-300 font-semibold">DEV</span>
      <select
        class="bg-gray-800 rounded px-1 min-w-0 flex-1"
        :value="scenarioId"
        @change="emit('pick', ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="s in scenarios" :key="s.id" :value="s.id">
          {{ s.title }}
        </option>
      </select>
      <button class="px-1 rounded bg-gray-700" @click="emit('move', 'back')">
        ◀
      </button>
      <span class="whitespace-nowrap">{{ t(":dev_event", [pos, total]) }}</span>
      <button class="px-1 rounded bg-gray-700" @click="emit('move', 'step')">
        ▶
      </button>
      <button class="px-1 rounded bg-gray-700" @click="emit('move', 'toEnd')">
        ▶▶
      </button>
      <button class="px-1 rounded bg-gray-700" @click="emit('move', 'reset')">
        {{ t(":dev_reset") }}
      </button>
    </div>
    <div class="px-2 pb-1">
      <button class="text-purple-300" @click="open = !open">
        {{ open ? "▾" : "▸" }} {{ t(":dev_details") }}
      </button>
      <div v-if="open" class="mt-1 text-gray-300">
        <div v-if="!recent.length" class="text-gray-500">
          {{ t(":dev_no_events") }}
        </div>
        <div v-for="(line, i) in recent" :key="i" class="truncate">
          {{ line }}
        </div>
        <div class="mt-1 text-purple-300">{{ t(":dev_drift") }}</div>
        <div v-for="d in drift" :key="d.version">
          {{ d.version }}:
          {{ d.parts.length ? d.parts.join("; ") : t(":dev_clean") }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Dev mode strip: scenario picker, step controls, recent events and drift counts.
// Origin: the purple strip of the spike mockup (spike/quest-mockups), made real.
// Read notes/quest-tracker/SOURCES.md before updating.
import { ref } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { DriftLine } from "../dev/summary";

defineProps<{
  scenarios: { id: string; title: string }[];
  scenarioId: string;
  pos: number;
  total: number;
  recent: string[];
  drift: DriftLine[];
}>();

const emit = defineEmits<{
  (e: "pick", id: string): void;
  (e: "move", m: "back" | "step" | "toEnd" | "reset"): void;
}>();

const { t } = useI18nNs("quest_tracker");
// Collapsed by default: the strip sits on top of a small overlay widget.
const open = ref(false);
</script>
