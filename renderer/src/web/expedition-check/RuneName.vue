<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- The outline holds the name and the "!" together: a loose "!" could belong to the
       next rune just as well. -->
  <span ref="root" :class="runeFrame(rune)" @mouseenter="enter" @mouseleave="leave"
    ><span :class="runeClass(rune)">{{ rune.runeId ?? "?" }}</span
    ><span v-if="showsDanger(rune)"
      class="ml-0.5 font-bold"
      :class="rune.group === 'avoid' ? 'text-white' : 'text-red-400'">!</span></span
  >
</template>

<script setup lang="ts">
// One rune's name, for the widget rows and the settings cards.
import { inject, onBeforeUnmount, ref, watch } from "vue";
import { POINTED_RUNE } from "./pointed-rune";
import { runeClass, runeFrame, showsDanger } from "./rune-display";
import type { ResolvedRune } from "./rune-value";

const props = defineProps<{ rune: ResolvedRune }>();

const root = ref<HTMLElement>(null!);
const pointed = inject(POINTED_RUNE, null);
function enter() {
  if (pointed) pointed.value = { el: root.value, rune: props.rune };
}
function leave() {
  if (pointed?.value?.el === root.value) pointed!.value = null;
}
// A new scan can change or remove the name under a mouse that doesn't move.
watch(
  () => props.rune,
  () => pointed?.value?.el === root.value && enter(),
);
onBeforeUnmount(leave);
</script>
