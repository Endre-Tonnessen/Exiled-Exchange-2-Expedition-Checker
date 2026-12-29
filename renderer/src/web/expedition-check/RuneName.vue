<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- The outline holds the name and the "!" together: a loose "!" could belong to the
       next rune just as well. -->
  <span :class="runeFrame(rune)" :title="title"
    ><span :class="runeClass(rune)">{{ rune.runeId ?? "?" }}</span
    ><span v-if="showsDanger(rune)"
      class="ml-0.5 font-bold"
      :class="rune.group === 'avoid' ? 'text-white' : 'text-red-400'">!</span></span
  >
</template>

<script setup lang="ts">
// One rune's name, for the widget rows and the settings cards.
import { computed } from "vue";
import { runeClass, runeFrame, runeTitle, showsDanger } from "./rune-display";
import { useRuneInfo } from "./rune-info";
import type { ResolvedRune } from "./rune-value";

const props = defineProps<{ rune: ResolvedRune }>();

const infos = useRuneInfo();
const title = computed(() =>
  runeTitle(props.rune, infos.value.get(props.rune.runeId ?? "")),
);
</script>
