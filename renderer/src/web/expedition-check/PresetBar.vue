<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div class="flex flex-col gap-1">
    <!-- The name is typed in the row itself: Electron has no prompt(). A press on the row
         beside the field, or on its label, must not count as leaving the field. -->
    <div v-if="typing" class="bar" @focusout="leave" @mousedown.self.prevent>
      <label @mousedown.self.prevent>
        {{ t(":preset_name") }}
        <input
          ref="field"
          v-model="typing.name"
          class="select-text rounded bg-gray-900 px-1"
          @keydown.enter="finish()"
          @keydown.esc.stop.prevent="typing = null"
        />
      </label>
      <button type="button" class="ok" @click="finish()">
        {{ t(":preset_ok") }}
      </button>
      <button type="button" class="btn" @click="typing = null">
        {{ t(":preset_cancel") }}
      </button>
    </div>
    <div v-else-if="asking" class="bar">
      <span>{{
        t(asking === "delete" ? ":preset_ask_delete" : ":preset_ask_reset", [
          presets.active,
        ])
      }}</span>
      <button type="button" class="ok" @click="answerYes">
        {{ t(":preset_yes") }}
      </button>
      <button type="button" class="btn" @click="asking = null">
        {{ t(":preset_no") }}
      </button>
    </div>
    <div v-else class="bar">
      <label class="flex items-center gap-1"
        >{{ t(":preset") }} <PresetMenu :config="config"
      /></label>
      <button
        type="button"
        class="btn"
        :disabled="presets.locked"
        @click="type('new')"
      >
        {{ t(":preset_new") }}
      </button>
      <button
        type="button"
        class="btn"
        :disabled="isDefault"
        @click="type('rename')"
      >
        {{ t(":preset_rename") }}
      </button>
      <button
        type="button"
        class="btn"
        :disabled="isDefault"
        @click="asking = 'delete'"
      >
        {{ t(":preset_delete") }}
      </button>
      <button
        type="button"
        class="btn"
        :disabled="isDefault"
        @click="asking = 'reset'"
      >
        {{ t(":preset_reset") }}
      </button>
    </div>
    <div v-if="typing?.problem" class="text-xs text-yellow-400">
      {{
        t(typing.problem === "taken" ? ":preset_taken" : ":preset_too_long", [
          cleanName(typing.name),
        ])
      }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { Config } from "@/web/Config";
import PresetMenu from "./PresetMenu.vue";
import {
  cleanName,
  createPreset,
  deletePreset,
  nameProblem,
  readPresets,
  renamePreset,
  resetPreset,
} from "./rune-presets";
import type { RuneRatingsFile } from "./rune-value";

const props = defineProps<{ config: Config; file: RuneRatingsFile }>();

const { t } = useI18nNs("expedition_check");
const presets = computed(() => readPresets(props.config.runePresets));
/** Default can't be renamed, deleted or reset. A locked value shows as Default too. */
const isDefault = computed(() => presets.value.active === null);

const typing = ref<{
  mode: "new" | "rename";
  name: string;
  problem: "taken" | "too-long" | null;
} | null>(null);
const asking = ref<"delete" | "reset" | null>(null);
const field = ref<HTMLInputElement | null>(null);

function type(mode: "new" | "rename") {
  const name = mode === "rename" ? presets.value.active! : "";
  typing.value = { mode, name, problem: null };
  nextTick(() => field.value?.focus());
}

/**
 * Enter or OK uses a good name and says what is wrong with another. Leaving the field
 * (`leaving`) uses a good name and drops any other. The field is closed first, so that the
 * focusout from its removal finds nothing to do.
 */
function finish(leaving = false) {
  const current = typing.value;
  if (!current) return;
  const raw = props.config.runePresets;
  const renaming =
    current.mode === "rename" ? presets.value.active! : undefined;
  const problem =
    current.name === renaming ? null : nameProblem(raw, current.name, renaming);
  if (!leaving && problem && problem !== "empty") {
    current.problem = problem;
    return;
  }
  typing.value = null;
  if (problem || current.name === renaming) return;
  props.config.runePresets =
    current.mode === "new"
      ? createPreset(raw, current.name, props.file)
      : renamePreset(raw, current.name);
}

// The browser reports this before the click on Save arrives, so Save needs to know nothing
// about a name being typed.
function leave(e: FocusEvent) {
  const row = e.currentTarget as HTMLElement;
  if (!row.contains(e.relatedTarget as Node | null)) finish(true);
}

function answerYes() {
  const raw = props.config.runePresets;
  props.config.runePresets =
    asking.value === "delete"
      ? deletePreset(raw)
      : resetPreset(raw, props.file);
  asking.value = null;
}
</script>

<style scoped lang="postcss">
/* Room is left at the right for Share and Import. */
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3125rem;
  min-height: 1.75rem;
}
.ok {
  padding: 0.125rem 0.75rem;
  border-radius: 0.25rem;
  background: theme("colors.green.700");
  color: theme("colors.white");
}
.ok:hover {
  background: theme("colors.green.600");
}
.btn {
  padding: 0.0625rem 0.5625rem;
  border-radius: 0.25rem;
  background: theme("colors.gray.700");
}
.btn:hover:enabled {
  background: theme("colors.gray.600");
}
.btn:disabled {
  opacity: 0.4;
  cursor: default;
}
</style>
