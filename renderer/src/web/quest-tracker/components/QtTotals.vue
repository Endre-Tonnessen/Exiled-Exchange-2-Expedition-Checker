<template>
  <div class="flex flex-wrap gap-1">
    <span
      v-for="c in totals"
      :key="c.kind"
      class="px-1.5 py-0.5 rounded bg-gray-700"
    >
      {{ labels.kind(c.kind) }} <b>{{ c.collected }}</b
      ><span class="text-gray-400">/{{ c.campaign }}</span>
    </span>
  </div>
</template>

<script setup lang="ts">
// Totals chips: collected out of the campaign total per buff kind.
// Origin: written for this fork (PHASE_3_WIDGET plan, Task 6); layout ported from the spike mockup.
// Read notes/quest-tracker/SOURCES.md before updating.
import type { TotalChip } from "../view/types";
import { useBuffLabels } from "./use-labels";

defineProps<{ totals: TotalChip[] }>();
const labels = useBuffLabels();
</script>
