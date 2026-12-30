<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- Named by the <label> each page puts around it. -->
  <select v-model="choice" :disabled="presets.locked" class="menu">
    <option :value="0">{{ t(":preset_default") }}</option>
    <option v-for="(name, i) in presets.names" :key="name" :value="i + 1">
      {{ name }}
    </option>
  </select>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { Config } from "@/web/Config";
import { readPresets, selectPreset } from "./rune-presets";

const props = defineProps<{ config: Config }>();

const { t } = useI18nNs("expedition_check");
const presets = computed(() => readPresets(props.config.runePresets));

// The options' values are positions, not names: Vue compares option values as text, so a
// preset called "null" would show as Default.
const choice = computed<number>({
  get: () => presets.value.names.indexOf(presets.value.active!) + 1,
  set(position) {
    props.config.runePresets = selectPreset(
      props.config.runePresets,
      position === 0 ? null : presets.value.names[position - 1],
    );
  },
});
</script>

<style scoped lang="postcss">
.menu {
  width: 11.25rem;
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
  border: 1px solid theme("colors.gray.600");
  background: theme("colors.gray.900");
}
.menu:disabled {
  opacity: 0.4;
}
</style>
