<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div class="px-2 py-1 space-y-1">
    <div
      v-if="status.missed.length"
      class="rounded border border-red-700 bg-red-900/60 px-2 py-1"
    >
      <div class="text-xs font-semibold text-red-300">
        {{ t(":missed_title", [status.missed.length]) }}
      </div>
      <div v-for="r in status.missed" :key="r.ids.join()" class="py-0.5">
        <div class="text-red-200">✘ {{ labels.row(r) }}</div>
        <div class="text-xs text-red-300">
          {{ r.source }} · {{ t(":go_back", [r.goBack ?? r.where, r.act]) }}
        </div>
      </div>
    </div>
    <div v-else class="text-green-400">✔ {{ t(":nothing_missed") }}</div>

    <div class="rounded border border-gray-600 bg-gray-900/60 px-2 py-1">
      <template v-if="status.next">
        <div class="text-xs text-gray-400">{{ t(":next_title") }}</div>
        <div>
          <span v-if="status.next.status === 'here'">📍</span>
          {{ labels.row(status.next) }}
          <span class="text-xs text-gray-400">{{ status.next.where }}</span>
        </div>
        <div v-if="thenLine" class="text-xs text-gray-500">{{ thenLine }}</div>
      </template>
      <div v-else-if="status.campaignDone" class="text-green-400">
        {{ t(":campaign_done") }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Status block on top of the one screen (DESIGN_UI §5.2): every sure miss with where to go
// back, else one green line; then the next buff and a dim line with what follows it.
// Only `missed` counts as missed: an assumed take (`unconfirmed`) never shows here.
// Origin: written for this fork (one-screen UI); layout from the mockup the owner picked.
// Read notes/quest-tracker/SOURCES.md before updating.
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { StatusVm } from "../view/types";
import { useBuffLabels } from "./use-labels";

const props = defineProps<{ status: StatusVm }>();
const { t } = useI18nNs("quest_tracker");
const labels = useBuffLabels();

// "then A, B · +3 more in Act 2"; parts with nothing to say are left out.
const thenLine = computed(() => {
  const s = props.status;
  const parts: string[] = [];
  if (s.after.length)
    parts.push(t(":then", [s.after.map((r) => labels.row(r)).join(", ")]));
  if (s.moreInAct > 0 && s.next)
    parts.push(t(":more_in_act", [s.moreInAct, s.next.act]));
  return parts.join(" · ");
});
</script>
