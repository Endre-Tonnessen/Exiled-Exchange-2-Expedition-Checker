<template>
  <div class="px-2 py-2 space-y-2">
    <div>
      <div class="text-xs text-gray-500 uppercase">{{ t(":next") }}</div>
      <template v-if="view.compact.next">
        <div>
          {{ view.compact.next.text }}
          <span
            v-for="b in view.compact.next.buffs"
            :key="b.id"
            class="text-yellow-300"
            >→ {{ labels.text(b) }}</span
          >
        </div>
        <div class="text-gray-400 text-xs">{{ view.compact.next.zone }}</div>
      </template>
      <div v-else class="text-gray-400">{{ t(":nothing_next") }}</div>
    </div>
    <QtTotals :totals="view.totals" />
    <div
      v-if="view.compact.missed.length"
      class="px-2 py-1 rounded bg-red-900/60 border border-red-700"
    >
      <div v-for="b in view.compact.missed" :key="b.id">
        ⚠ {{ t(":missed") }} <b>{{ labels.text(b) }}</b>
        <span v-if="b.goBack"
          >({{ b.where }}) {{ t(":still_reachable", [b.goBack]) }}</span
        >
      </div>
    </div>
    <div
      v-if="view.compact.coming"
      class="px-2 py-1 rounded bg-yellow-900/50 border border-yellow-700 text-xs"
    >
      {{ t(":coming_up") }} {{ view.compact.coming.where }}:
      <b>{{ labels.text(view.compact.coming) }}</b>
    </div>
  </div>
</template>

<script setup lang="ts">
// Compact view: the next step, totals, a banner for missed rewards, and what is next.
// Origin: written for this fork (PHASE_3_WIDGET plan, Task 6); layout ported from the
// spike mockup.
// Read notes/quest-tracker/SOURCES.md before updating.
import { useI18nNs } from "@/web/i18n";
import type { QuestView } from "../view/types";
import QtTotals from "./QtTotals.vue";
import { useBuffLabels } from "./use-labels";

defineProps<{ view: QuestView }>();
const { t } = useI18nNs("quest_tracker");
const labels = useBuffLabels();
</script>
