<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- The outline holds the name and the "!" together: a loose "!" could belong to the
       next rune just as well. -->
  <span :class="danger ? 'rounded border border-red-600 px-1' : ''" :title="runeTitle(rune)"
    ><span :class="runeClass(rune)">{{ rune.runeId ?? "?" }}</span
    ><span v-if="danger" class="ml-0.5 font-bold text-red-400">!</span></span
  >
</template>

<script setup lang="ts">
// One rune's name, for the widget rows, the settings cards and the legend.
import { computed } from "vue";
import { runeClass, runeTitle, showsDanger } from "./rune-display";
import type { ResolvedRune } from "./rune-value";

const props = defineProps<{ rune: ResolvedRune }>();

const danger = computed(() => showsDanger(props.rune));
</script>
