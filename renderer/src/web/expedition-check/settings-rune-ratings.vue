<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div class="flex select-none flex-col gap-[0.4375rem] p-2 text-sm">
    <!-- On the title's line, as the tab has no height to spare. -->
    <div class="flex items-baseline justify-between gap-2">
      <h3
        ref="heading"
        tabindex="-1"
        class="text-base font-semibold leading-5 text-white"
      >
        {{ t(":ratings_title") }}
      </h3>
      <span
        v-if="unsaved"
        data-unsaved
        class="whitespace-nowrap text-xs text-yellow-400"
        >{{ t(":ratings_unsaved") }}</span
      >
    </div>

    <div v-if="failed" class="text-yellow-400">{{ t(":ratings_failed") }}</div>
    <template v-else-if="file">
      <div v-if="!configWidget.trackRunes" class="text-xs text-yellow-400">
        {{ t(":ratings_off") }}
      </div>
      <div v-if="locked" class="text-xs text-yellow-400">
        {{ t(":ratings_locked") }}
      </div>

      <PresetBar :config="config" :file="file" :runes="ids()" />
      <div v-if="showMade" class="text-xs text-yellow-400">
        {{ t(":preset_made", [made]) }}
      </div>

      <div class="flex flex-col gap-0.5">
        <div
          v-for="row in rows"
          :key="row.group"
          class="row"
          :class="[
            `zone-${row.group}`,
            { over: drag.over.value === row.group },
          ]"
          :data-group="row.group"
        >
          <div
            class="label"
            data-group-name
            @mouseenter="point({ group: row.group })"
            @mouseleave="point(null)"
          >
            {{ t(":group_" + row.group) }}
            <span v-if="isDanger(row.group)" class="bang">!</span>
          </div>
          <div class="flex min-h-[1.5rem] flex-wrap content-start gap-1">
            <RuneChip
              v-for="chip in row.chips"
              :key="chip.rune.id"
              :rune="chip.rune"
              :group="row.group"
              :differs="chip.differs"
              :is-new="chip.isNew"
              :selected="selected === chip.rune.id"
              :class="{ 'opacity-40': drag.dragged.value === chip.rune.id }"
              @mousedown="startDrag(chip.rune.id, $event)"
              @click="choose(chip.rune.id)"
              @keydown.enter.prevent="choose(chip.rune.id)"
              @keydown.space.prevent="choose(chip.rune.id)"
              @mouseenter="point({ rune: chip.rune.id })"
              @mouseleave="point(null)"
            />
          </div>
        </div>
      </div>

      <!-- A fixed height, so the rows don't jump as the pointer moves over them. -->
      <div class="box" data-box>
        <template v-if="shown.group">
          <h4 class="title">{{ t(":group_" + shown.group) }}</h4>
          <div>{{ t(":meaning_" + shown.group) }}</div>
        </template>
        <div
          v-else-if="shown.rune"
          class="rune"
          :class="{ pictured: shown.rune.image }"
        >
          <img
            v-if="shown.rune.image"
            :src="shown.rune.image"
            :class="shown.rune.colour"
            alt=""
          />
          <div>
            <h4 class="title">{{ shown.rune.id }}</h4>
            <div class="texts">
              <span class="text-gray-500">{{ t(":rune_normal") }}</span>
              <span>{{ shown.rune.normal }}</span>
              <span class="text-gray-500">{{ t(":rune_power") }}</span>
              <span class="text-orange-300">{{ shown.rune.power }}</span>
            </div>
          </div>
        </div>
        <div v-else class="text-xs text-gray-300">{{ t(":ratings_hint") }}</div>
      </div>

      <!-- Not teleported, so that it is hidden together with the window. -->
      <div
        v-if="drag.dragged.value"
        data-dragged
        class="pointer-events-none fixed rounded border border-blue-400 bg-gray-900 px-2"
        style="z-index: 3"
        :style="{
          left: `${drag.position.value.x + 8}px`,
          top: `${drag.position.value.y + 8}px`,
        }"
      >
        {{ drag.dragged.value }}
      </div>
    </template>
  </div>
</template>

<script lang="ts">
export default {
  name: "expedition_check.ratings_name",
};
</script>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from "vue";
import { useI18nNs } from "@/web/i18n";
import { AppConfig } from "@/web/Config";
import { configProp } from "../settings/utils.js";
import type { ExpeditionWidget } from "@/web/overlay/widgets";
import PresetBar from "./PresetBar.vue";
import RuneChip from "./RuneChip.vue";
import { useRuneDrag } from "./rune-drag";
import { RUNE_GROUPS, isDanger, type RuneGroup } from "./rune-groups";
import { loadRuneInfo, type RuneInfo } from "./rune-info";
import {
  differsFromDefault,
  markKnown,
  moveRune,
  newRunes,
  readPresets,
  resolvePreset,
  samePresets,
} from "./rune-presets";
import { loadRuneRatings, verdictOf, type RuneRatingsFile } from "./rune-value";

const props = defineProps(configProp<ExpeditionWidget>());
const { t } = useI18nNs("expedition_check");

// The presets live in `config.runePresets`, the settings window's copy, and nowhere else.
// Every edit writes there, so Save and Cancel need to know nothing about this tab.
const infos = shallowRef<RuneInfo[]>([]);
/** null until both files have answered, and for good when one of them failed */
const file = shallowRef<RuneRatingsFile | null>(null);
const failed = ref(false);

const ids = () => infos.value.map((rune) => rune.id);
const presets = computed(() => readPresets(props.config.runePresets));
const locked = computed(() => presets.value.locked);
// An item price check closes the window and drops what isn't saved, without asking.
const unsaved = computed(
  () => !samePresets(props.config.runePresets, AppConfig().runePresets),
);

Promise.all([loadRuneInfo(), loadRuneRatings()]).then(([runes, ratings]) => {
  if (runes.length === 0 || ratings.runes.length === 0) {
    failed.value = true;
    return;
  }
  infos.value = runes;
  file.value = ratings;
  // Starts the list of seen runes, for the "new" tag after a later update. Kept only if the
  // player presses Save.
  props.config.runePresets = markKnown(props.config.runePresets, ids());
});

const rows = computed(() => {
  const ratings = file.value!;
  const raw = props.config.runePresets;
  const verdicts = resolvePreset(raw, ratings);
  const unseen = newRunes(raw, ids(), ratings);
  const chips = infos.value.map((rune) => ({
    rune,
    group: verdictOf(verdicts, rune.id).group,
    differs: differsFromDefault(raw, rune.id, ratings),
    isNew: unseen.includes(rune.id),
  }));
  return RUNE_GROUPS.map((group) => ({
    group,
    chips: chips.filter((chip) => chip.group === group),
  }));
});

// "Edit rune ratings" goes away with its page, and the keyboard focus with it: without this
// the next Tab would start at the top of the window.
const heading = ref<HTMLElement | null>(null);
onMounted(() => {
  if (document.activeElement === document.body) heading.value?.focus();
});

/** The clicked rune. */
const selected = ref<string | null>(null);
const pointed = shallowRef<{ rune?: string; group?: RuneGroup } | null>(null);
/** The preset that a move on Default made, to say so while it holds a change. */
const made = ref<string | null>(null);
const showMade = computed(
  () =>
    made.value !== null &&
    made.value === presets.value.active &&
    rows.value.some((row) => row.chips.some((chip) => chip.differs)),
);

const drag = useRuneDrag((runeId, group) => {
  if (locked.value) return;
  const raw = props.config.runePresets;
  const next = moveRune(raw, runeId, group, file.value!);
  if (next === raw) return;
  const wasDefault = presets.value.active === null;
  props.config.runePresets = markKnown(next, ids(), runeId);
  if (wasDefault) made.value = presets.value.active;
});

function startDrag(runeId: string, e: MouseEvent) {
  if (!locked.value) drag.start(runeId, e);
}

function choose(runeId: string) {
  selected.value = runeId;
  props.config.runePresets = markKnown(props.config.runePresets, ids(), runeId);
}

// The box stays as it is while a rune is being dragged over other runes.
function point(target: typeof pointed.value) {
  if (!drag.dragged.value) pointed.value = target;
}
// The pointer left the dragged rune unnoticed, so forget it, or the box would go on
// explaining it.
watch(drag.dragged, (runeId) => {
  if (runeId === null) pointed.value = null;
});

const shown = computed(() => {
  const group = pointed.value?.group;
  const id = pointed.value?.rune ?? selected.value;
  return { group, rune: infos.value.find((rune) => rune.id === id) };
});
</script>

<style scoped lang="postcss">
/* Not the bare group names: the chips have those, and take these scoped styles too. */
.row {
  display: grid;
  grid-template-columns: 4.875rem 1fr;
  gap: 0.5rem;
  padding: 0.25rem 0.4375rem;
  border-radius: 0.25rem;
  border: 1px solid theme("colors.gray.700");
  border-left-width: 4px;
  background: #252e3e;
}
.zone-great {
  border-left-color: theme("colors.green.600");
  background: #22483a;
}
.zone-great .label {
  color: theme("colors.green.200");
}
.zone-good {
  border-left-color: theme("colors.green.400");
  background: #263d3d;
}
.zone-good .label,
.zone-risky .label {
  color: theme("colors.green.400");
}
.zone-risky {
  border-left-color: theme("colors.red.600");
  background: #2f3a3c;
}
.zone-poor {
  border-left-color: theme("colors.orange.500");
  background: #40372f;
}
.zone-poor .label {
  color: theme("colors.orange.400");
}
.zone-avoid {
  border-left-color: theme("colors.red.400");
  background: #5a2a30;
}
.zone-avoid .label {
  color: theme("colors.red.200");
  font-weight: 700;
}
.zone-neutral {
  border-left-color: theme("colors.gray.600");
}
.zone-neutral .label {
  color: theme("colors.gray.400");
}
.row.over {
  border-color: theme("colors.blue.400");
  background: theme("colors.blue.900");
}
.zone-risky .bang {
  color: theme("colors.red.400");
  font-weight: 700;
}

.box {
  position: sticky;
  bottom: 0;
  z-index: 2;
  height: 7rem;
  overflow: auto;
  padding: 0.5rem 0.625rem;
  border-radius: 0.25rem;
  border: 1px solid theme("colors.gray.600");
  background: theme("colors.gray.900");
  box-shadow: 0 -0.5rem 1rem #0006;
}
.title {
  font-size: 1rem;
  font-weight: 700;
}
/* Into the box's padding: two runes (Prismatic, Tempest) run to two lines on both sides, and
   without this they need 11 px more than the box has. */
.rune {
  margin: -0.375rem 0;
}
.rune.pictured {
  display: grid;
  grid-template-columns: 4rem 1fr;
  gap: 0.75rem;
  align-items: center;
  min-height: 5.875rem;
}
.rune img {
  width: 4rem;
  height: 4rem;
  object-fit: contain;
}
/* The file is as blue as the others; in game Opulent's frame is gold (the approved mockup). */
.rune img.gold {
  filter: hue-rotate(200deg) saturate(1.6);
}
.texts {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.125rem 0.75rem;
  margin-top: 0.1875rem;
}
</style>
