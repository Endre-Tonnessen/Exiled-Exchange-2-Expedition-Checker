<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-ee2: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div class="py-1">
    <div v-for="act in view.buffActs" :key="act.id">
      <div
        class="flex items-center px-2 py-0.5 bg-gray-700 cursor-pointer"
        @click="toggle(act)"
      >
        <span class="w-4">{{ isOpen(act) ? "▾" : "▸" }}</span>
        <span class="font-semibold">{{ act.name }}</span>
        <span class="ml-auto text-xs text-gray-300">
          {{ t(":act_summary", [act.done, act.total]) }}
          <span v-if="act.missed" class="text-red-400">
            · {{ t(":act_missed", [act.missed]) }}</span
          >
        </span>
      </div>
      <template v-if="isOpen(act)">
        <div v-for="b in act.rows" :key="b.ids.join()">
          <div
            class="flex items-start gap-2 px-2 py-0.5 cursor-pointer hover:bg-gray-700/40"
            :class="[
              STATUS_CLASS[b.status],
              b.status === 'here' ? 'border-l-2 border-yellow-400' : '',
            ]"
            :title="b.confirm ? t(`:confirm_${b.confirm}`) : undefined"
            @click="click(b)"
          >
            <span class="w-4 text-center">{{ STATUS_ICON[b.status] }}</span>
            <div class="flex-1">
              <div>
                {{ labels.row(b) }}
                <span
                  v-if="b.status === 'unconfirmed'"
                  class="ml-0.5 text-xs text-gray-300"
                  :title="t(':assumed_hint')"
                  >?</span
                >
                <span
                  v-if="b.choice"
                  class="ml-1 text-xs px-1 rounded bg-yellow-800 text-gray-100"
                  >{{ t(":choice") }}</span
                >
              </div>
              <div class="text-xs text-gray-500">
                {{ b.where }} · {{ b.source }}
              </div>
              <div v-if="b.goBack" class="text-xs">
                {{ t(":go_back_zone", [b.goBack]) }}
              </div>
            </div>
          </div>
          <!-- A choice row never flips: the player names the option (DESIGN_UI §5.3). -->
          <div
            v-if="b.options && openChoice === b.ids.join()"
            class="flex flex-wrap gap-1 px-2 pb-1 pl-8"
          >
            <span class="text-xs text-gray-400 w-full">{{ t(":pick_option") }}</span>
            <button
              v-for="o in b.options"
              :key="o.id"
              class="px-1.5 py-0.5 rounded hover:bg-gray-600"
              :class="o.picked ? 'bg-green-800' : 'bg-gray-700'"
              @click="pick(b, o.id)"
            >
              {{ labels.text(o) }}
            </button>
            <button
              class="px-1.5 py-0.5 rounded bg-gray-700 hover:bg-gray-600"
              @click="pick(b, null)"
            >
              {{ t(":not_taken") }}
            </button>
          </div>
        </div>
      </template>
    </div>

    <div
      v-if="view.unassigned.length"
      class="mt-1 px-2 py-1 bg-gray-800 space-y-1"
    >
      <div v-for="u in view.unassigned" :key="u.key">
        <div class="text-xs text-gray-400">
          {{ t(":unassigned") }} {{ u.text ?? "" }}
        </div>
        <div class="flex flex-wrap gap-1">
          <button
            v-for="c in u.candidates"
            :key="c.id"
            class="px-1.5 py-0.5 rounded bg-gray-700 hover:bg-gray-600"
            @click="emit('assign', u.key, c.id)"
          >
            {{ labels.text(c) }}
            <span class="text-gray-500 text-xs">{{ c.where }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="px-2 pt-1 text-xs text-gray-400">
      {{ t(":limits_notice") }}
      <a
        href="https://poe.ninja"
        target="_blank"
        rel="noopener"
        class="underline"
        >poe.ninja</a
      >
    </div>
  </div>
</template>

<script setup lang="ts">
// The buff list of the one screen: permanent rewards by act in play order, done rows
// faded green, a click flips a row (or opens a choice row's options), plus the
// unassigned block. Open state is local and keyed by act id; a finished act starts
// closed when the setting says so (an act with a miss is never finished).
// Origin: written for this fork (quest tracker Phase 3; one-screen UI, DESIGN_UI §5.3).
// Read notes/quest-tracker/SOURCES.md before updating.
import { reactive, ref } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { BuffActVm, BuffRow, QuestView } from "../view/types";
import { STATUS_CLASS, STATUS_ICON, useBuffLabels } from "./use-labels";

const props = defineProps<{ view: QuestView; collapseFinished: boolean }>();
const emit = defineEmits<{
  // Call signatures: Vue 3.2 does not read the named-tuple form.
  (e: "flip", row: BuffRow): void;
  (e: "pick", row: BuffRow, optionId: string | null): void;
  (e: "assign", key: string, buffId: string): void;
}>();
const { t } = useI18nNs("quest_tracker");
const labels = useBuffLabels();

const toggled = reactive<Record<string, boolean>>({});
function isOpen(act: BuffActVm): boolean {
  return toggled[act.id] ?? !(props.collapseFinished && act.finished);
}
function toggle(act: BuffActVm) {
  toggled[act.id] = !isOpen(act);
}

// The choice row whose options are showing, by its ids.
const openChoice = ref<string | null>(null);
function click(b: BuffRow) {
  if (!b.options) return emit("flip", b);
  const key = b.ids.join();
  openChoice.value = openChoice.value === key ? null : key;
}
function pick(b: BuffRow, optionId: string | null) {
  openChoice.value = null;
  emit("pick", b, optionId);
}
</script>
