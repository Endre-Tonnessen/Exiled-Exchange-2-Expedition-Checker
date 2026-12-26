<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <!-- Always ONE line. At 4K the game's rows are about 95 px apart and one line takes 90, so
       a second line hides the box above (FINDINGS R62). Price first, so every price starts
       at the same place; the name last, as it is only for checking what was read, and it is
       what gets cut when the space is limited (the settings cards). -->
  <div class="flex items-baseline gap-x-3 whitespace-nowrap">
    <span class="shrink-0 text-lg font-semibold" :class="priceClass">{{ priceLabel(row) }}</span>
    <span v-if="mode && (listed.length || row.runesUnread)" class="shrink-0 flex items-baseline gap-x-2">
      <span v-for="rune in listed" :key="rune.index" :class="runeClass(rune)" :title="runeTitle(rune)">{{
        rune.runeId ?? "?"
      }}</span>
      <span v-if="row.runesUnread" class="text-gray-500">{{ t("expedition_check.runes_unread") }}</span>
    </span>
    <span v-if="names === 'shown'" class="min-w-0 truncate text-sm text-gray-500"
      >{{ row.quantity }}x {{ row.displayName }}</span
    >
  </div>
</template>

<script setup lang="ts">
// One rendered reward row. Deliberately knows nothing about positioning - the
// widget places it absolutely against the game's own rows, the settings preview
// stacks a few of them normally - so both get identical markup from one source.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  runeClass,
  runeTitle,
  runesToShow,
  type RuneDisplayMode,
  type ExpeditionRowData,
} from "./rune-display";
import type { RewardNames } from "./reward-names";
import { priceLabel } from "./price-label";

const props = defineProps<{
  row: ExpeditionRowData;
  /** null: rune tracking is off */
  mode: RuneDisplayMode | null;
  names: RewardNames;
  /** Already-resolved colour for the price, so this component stays free of
   * ranking logic - the widget computes it from the live panel, the preview
   * passes a fixed one. */
  priceClass: string;
}>();

const { t } = useI18n();
const listed = computed(() => (props.mode ? runesToShow(props.row.runes, props.mode) : []));
</script>
