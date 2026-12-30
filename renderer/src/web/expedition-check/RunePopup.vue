<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- tippy moves the inner element into its own box on the page, outside #app, so it needs
       the app's font again. -->
  <div ref="host" class="hidden">
    <div
      ref="content"
      class="font-poe-sc p-1 text-sm text-gray-100"
      data-rune-popup
    >
      <RuneCard v-if="shown" :info="shown.info">
        <template #beside-name>
          <span
            class="ml-2 text-sm font-normal"
            :class="groupLook(shown.rune.group)"
            >{{ t(":group_" + shown.rune.group)
            }}<span v-if="isDanger(shown.rune.group)"> !</span></span
          >
        </template>
        <div v-if="shown.rune.carriesForward" class="mt-1 text-yellow-400">
          {{ t(":frame_gold") }}
        </div>
        <div
          v-else-if="shown.rune.carriesForward === null"
          class="mt-1 text-gray-400"
        >
          {{ t(":frame_unread") }}
        </div>
      </RuneCard>
    </div>
  </div>
</template>

<script setup lang="ts">
// The box beside the rune's name that the mouse points at. One for the whole widget: with
// every rune shown there are dozens of names. tippy is used directly, as upstream's
// Popover.vue is white and makes one box per target.
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import tippy, { type Instance } from "tippy.js";
import "tippy.js/dist/tippy.css";
import { useI18nNs } from "@/web/i18n";
import RuneCard from "./RuneCard.vue";
import type { PointedRune } from "./pointed-rune";
import { groupLook } from "./rune-display";
import { isDanger } from "./rune-groups";
import { loadRuneInfo, type RuneInfo } from "./rune-info";

const props = defineProps<{ pointed: PointedRune | null }>();
const { t } = useI18nNs("expedition_check");

const infos = shallowRef<RuneInfo[]>([]);
loadRuneInfo().then((runes) => (infos.value = runes));

/** null also when the texts failed to load: without them there is nothing to say. */
const shown = computed(() => {
  const rune = props.pointed?.rune;
  const info = infos.value.find(({ id }) => id === rune?.runeId);
  return rune && info ? { rune, info } : null;
});

const host = ref<HTMLElement>(null!);
const content = ref<HTMLElement>(null!);
let popup: Instance | undefined;

onMounted(() => {
  popup = tippy(host.value, {
    content: content.value,
    trigger: "manual",
    hideOnClick: false,
    // Above the row, so the row itself stays readable; tippy turns it when there is no room.
    placement: "top-start",
    offset: [0, 12],
    arrow: false,
    duration: 0,
    maxWidth: "36rem",
    theme: "rune",
    appendTo: () => document.body,
  });
});
onBeforeUnmount(() => popup?.destroy());

// After the new text is in the box: its size decides where the box fits.
watch(
  [shown, () => props.pointed?.el],
  ([rune, el]) => {
    if (!rune || !el) return popup?.hide();
    popup?.setProps({
      getReferenceClientRect: () => el.getBoundingClientRect(),
    });
    popup?.show();
  },
  { flush: "post" },
);
</script>

<style lang="postcss">
/* Not scoped: tippy makes this element. */
.tippy-box[data-theme~="rune"] {
  @apply rounded border border-gray-600 bg-gray-900;
  box-shadow: 0 0.25rem 1rem #000a;
}
</style>
