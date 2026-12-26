<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- A setting whose options differ in how they LOOK is easier to choose from
       a rendered example than from a label, so each option is a card holding
       its own preview (the #preview slot). The whole card is the button. -->
  <div
    role="radiogroup"
    class="grid gap-2"
    :style="{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }"
    @keydown="onKey"
  >
    <button
      v-for="(option, i) in options"
      :key="String(option.value)"
      type="button"
      role="radio"
      :aria-checked="option.value === modelValue"
      :tabindex="isTabStop(i) ? 0 : -1"
      class="rounded p-1.5 flex flex-col gap-1 text-left cursor-pointer min-w-0"
      :class="
        option.value === modelValue
          ? 'ring-[3px] ring-[#38bdf8] bg-[#12507a]'
          : 'bg-gray-700/40 ring-1 ring-gray-600 hover:bg-gray-700/70'
      "
      @click="emit('update:modelValue', option.value)"
    >
      <!-- Ring and card colour mark the selected card; the label only turns bold. A white
           label plus a bullet read as a second title on top of the card, and a tick was
           clutter (owner). The colours are spelled out because tailwind.config.js has no
           `sky`: `ring-sky-400` silently fell back to a ring fainter than the grey one
           around the unselected cards (contrast 2.0 against 3.0; now 5.6). -->
      <div class="flex flex-wrap items-baseline gap-x-1.5 text-xs">
        <span class="text-gray-100" :class="{ 'font-bold': option.value === modelValue }">{{
          option.label
        }}</span>
        <span v-if="option.sub" class="text-gray-300">{{ option.sub }}</span>
      </div>
      <slot name="preview" :value="option.value" />
    </button>
  </div>
</template>

<script setup lang="ts">
// Not generic (`<script setup generic>` needs Vue 3.3, this repo is on 3.2): the
// only values used are strings and booleans, so that is the type.
type Value = string | boolean;

const props = defineProps<{
  modelValue: Value;
  options: Array<{ value: Value; label: string; sub?: string }>;
  /** Defaults to one column per option. */
  columns?: number;
}>();
const emit = defineEmits<{ (e: "update:modelValue", value: Value): void }>();

// Radio-group behaviour: one tab stop (the selected card, or the first when
// nothing matches), arrow keys move the selection.
function isTabStop(i: number) {
  const selected = props.options.findIndex((o) => o.value === props.modelValue);
  return i === (selected === -1 ? 0 : selected);
}

function onKey(e: KeyboardEvent) {
  const step =
    e.key === "ArrowRight" || e.key === "ArrowDown"
      ? 1
      : e.key === "ArrowLeft" || e.key === "ArrowUp"
        ? -1
        : 0;
  if (!step) return;
  e.preventDefault();
  const n = props.options.length;
  const current = Math.max(
    0,
    props.options.findIndex((o) => o.value === props.modelValue),
  );
  const next = (current + step + n) % n;
  emit("update:modelValue", props.options[next].value);
  // From the DOM, not a v-for template ref: Vue 3.2 doesn't guarantee that array
  // is in option order, so the wrong card could take focus.
  const radios = (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]');
  radios[next]?.focus();
}
</script>
