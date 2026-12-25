<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- A rule above every section but the first (`first:`), so the screen reads
       as a short list of named groups rather than one long run of options. -->
  <section class="flex flex-col gap-2 border-t border-gray-600 pt-4 first:border-t-0 first:pt-0">
    <h3 class="text-base font-semibold text-white">
      {{ title }}
      <span
        v-if="experimental"
        class="ml-1 text-amber-400 text-xs border border-amber-500 rounded px-1 font-normal align-middle"
        >{{ experimental }}</span
      >
    </h3>
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  /** The pill's text; leave unset for a stable section. A pill, not words in a
   * label, so "experimental" is visible without being part of the name. */
  experimental?: string;
}>();
</script>
