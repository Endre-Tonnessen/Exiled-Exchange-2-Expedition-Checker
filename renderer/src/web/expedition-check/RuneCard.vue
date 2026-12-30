<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div :class="{ pictured: info.image }">
    <img v-if="info.image" :src="info.image" :class="info.colour" alt="" />
    <div>
      <h4 class="title">{{ info.id }}<slot name="beside-name" /></h4>
      <div class="texts">
        <span class="text-gray-500">{{ t(":rune_normal") }}</span>
        <span>{{ info.normal }}</span>
        <span class="text-gray-500">{{ t(":rune_power") }}</span>
        <span class="text-orange-300">{{ info.power }}</span>
      </div>
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
// What one rune does, for the Rune ratings tab and the overlay's pop-up. Without a box of its
// own: the two places need different ones.
import { useI18nNs } from "@/web/i18n";
import type { RuneInfo } from "./rune-info";

defineProps<{ info: RuneInfo }>();

const { t } = useI18nNs("expedition_check");
</script>

<style scoped lang="postcss">
.title {
  font-size: 1rem;
  font-weight: 700;
}
.pictured {
  display: grid;
  grid-template-columns: 4rem 1fr;
  gap: 0.75rem;
  align-items: center;
}
img {
  width: 4rem;
  height: 4rem;
  object-fit: contain;
}
/* The file is as blue as the others; in game Opulent's frame is gold (the approved mockup). */
img.gold {
  filter: hue-rotate(200deg) saturate(1.6);
}
.texts {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.125rem 0.75rem;
  margin-top: 0.1875rem;
}
</style>
