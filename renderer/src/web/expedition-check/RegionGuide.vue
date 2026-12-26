<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- How to place the capture box. Shown beside the box while it is dragged, when the
       settings window is hidden and this is all there is to read (owner), and under
       "Region tips" in the settings. -->
  <div class="flex flex-col gap-3">
    <div v-for="example in EXAMPLES" :key="example.key" class="flex flex-col gap-1">
      <div class="font-semibold" :class="example.good ? 'text-green-400' : 'text-red-400'">
        {{ example.good ? "✓" : "✗" }} {{ t(":" + example.key) }}
      </div>
      <div class="relative overflow-hidden rounded">
        <img src="/images/expedition/region-example.webp" class="block w-full" alt="" />
        <!-- The strip past the rows: some 40 px of it at 4K lose the runes (FINDINGS R64). -->
        <div
          v-if="!example.good"
          class="absolute inset-y-0 bg-red-600/50"
          :style="{ left: ROWS_END, right: '1%' }"
        ></div>
        <div
          class="absolute border-4"
          :class="example.good ? 'border-green-500' : 'border-red-500'"
          :style="{ left: '0.4%', top: '1%', bottom: '1%', right: example.good ? '7%' : '1%' }"
        ></div>
      </div>
    </div>
    <ul class="list-disc pl-5 flex flex-col gap-1 text-gray-100">
      <li>{{ t(":fit_tip_left") }}</li>
      <li>{{ t(":fit_tip_right") }}</li>
      <li>{{ t(":fit_tip_below") }}</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { useI18nNs } from "@/web/i18n";

const { t } = useI18nNs("expedition_check");

const EXAMPLES = [
  { key: "fit_good", good: true },
  { key: "fit_bad", good: false },
];
/** where the reward rows end in the example picture */
const ROWS_END = "92.8%";
</script>
