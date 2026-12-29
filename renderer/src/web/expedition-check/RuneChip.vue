<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- One element, so the tab can put its mouse and key handlers straight on it. -->
  <span
    role="button"
    tabindex="0"
    class="chip"
    :class="[group, { danger: isDanger(group), selected }]"
    :aria-pressed="selected"
    :data-rune="rune.id"
    :data-differs="differs || undefined"
  >
    <span v-if="rune.colour" class="colour" :class="rune.colour"></span>
    {{ rune.id }}
    <span v-if="isDanger(group)" class="bang">!</span>
    <span v-if="isNew" class="new">{{ t(":ratings_new") }}</span>
    <span v-if="differs" class="differs" :title="t(':ratings_differs')"></span>
  </span>
</template>

<script setup lang="ts">
import { useI18nNs } from "@/web/i18n";
import type { RuneInfo } from "./rune-info";
import { isDanger, type RuneGroup } from "./rune-groups";

defineProps<{
  rune: RuneInfo;
  group: RuneGroup;
  /** rated differently than in Default */
  differs: boolean;
  isNew: boolean;
  selected: boolean;
}>();

const { t } = useI18nNs("expedition_check");
</script>

<style scoped lang="postcss">
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.1875rem;
  padding: 0.0625rem 0.4375rem;
  border-radius: 0.25rem;
  border: 1px solid theme("colors.gray.700");
  background: theme("colors.gray.900");
  cursor: grab;
}
.chip.great {
  background: theme("colors.green.800");
  color: theme("colors.green.200");
}
.chip.good,
.chip.risky {
  color: theme("colors.green.400");
}
.chip.poor {
  color: theme("colors.orange.400");
}
.chip.avoid {
  background: theme("colors.red.800");
  color: theme("colors.white");
}
.chip.neutral {
  color: theme("colors.gray.500");
}
.chip.danger {
  border-color: theme("colors.red.600");
}
/* The app removes every focus outline (App.vue), so the keyboard needs this ring. */
.chip:hover,
.chip:focus-visible,
.chip.selected {
  box-shadow: 0 0 0 1px theme("colors.blue.400");
}

/* The colour of the rune's symbol in game, as a small diamond. */
.colour {
  width: 0.5rem;
  height: 0.5rem;
  margin-right: 0.1875rem;
  flex: none;
  transform: rotate(45deg);
}
.colour.blue {
  background: #4aa8ff;
}
.colour.purple {
  background: #c77dff;
}
.colour.gold {
  background: #f6c945;
}
.bang {
  margin-left: 0.125rem;
  font-weight: 700;
  color: theme("colors.red.400");
}
.avoid .bang {
  color: theme("colors.white");
}
.new {
  padding: 0 0.25rem;
  border-radius: 0.1875rem;
  background: theme("colors.yellow.400");
  color: theme("colors.gray.900");
  font-size: 0.6875rem;
  line-height: 0.875rem;
  font-weight: 700;
}
.differs {
  width: 0.375rem;
  height: 0.375rem;
  border-radius: 50%;
  background: theme("colors.blue.400");
}
</style>
