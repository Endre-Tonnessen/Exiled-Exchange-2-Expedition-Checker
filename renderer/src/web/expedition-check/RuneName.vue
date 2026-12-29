<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- The outline holds the name and the "!" together: a loose "!" could belong to the
       next rune just as well. -->
  <span :class="runeFrame(rune)" :title="runeTitle(rune)"
    ><span :class="runeClass(rune)">{{ rune.runeId ?? "?" }}</span
    ><span v-if="showsDanger(rune)"
      class="ml-0.5 font-bold"
      :class="rune.group === 'avoid' ? 'text-white' : 'text-red-400'">!</span></span
  >
</template>

<script setup lang="ts">
// One rune's name, for the widget rows, the settings cards and the legend.
import { runeClass, runeFrame, runeTitle, showsDanger } from "./rune-display";
import type { ResolvedRune } from "./rune-value";

defineProps<{ rune: ResolvedRune }>();
</script>
