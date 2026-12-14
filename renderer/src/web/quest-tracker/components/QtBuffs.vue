<template>
  <div class="py-1">
    <div class="px-2 pb-1"><QtTotals :totals="view.totals" /></div>
    <div v-for="act in view.buffActs" :key="act.id">
      <div
        class="flex items-center px-2 py-0.5 bg-gray-700 cursor-pointer"
        @click="toggle(act)"
      >
        <span class="w-4">{{ isOpen(act) ? "▾" : "▸" }}</span>
        <span class="font-semibold">{{ act.name }}</span>
        <span class="ml-auto text-xs text-gray-300">
          {{ t(":act_summary", [act.collected, act.total]) }}
          <template v-if="act.unconfirmed">
            · {{ t(":act_unconfirmed", [act.unconfirmed]) }}</template
          >
          <template v-if="act.missed">
            · {{ t(":act_missed", [act.missed]) }}</template
          >
        </span>
      </div>
      <template v-if="isOpen(act)">
        <div
          v-for="b in act.rows"
          :key="b.id"
          class="flex items-start gap-2 px-2 py-0.5"
          :class="{
            'bg-gray-700/60 border-l-2 border-yellow-400': b.status === 'here',
          }"
        >
          <span class="w-4 text-center" :class="STATUS_CLASS[b.status]">{{
            STATUS_ICON[b.status]
          }}</span>
          <div class="flex-1">
            <div>
              <span :class="b.status === 'collected' ? 'text-gray-400' : ''">{{
                labels.text(b)
              }}</span>
              <span
                v-if="b.choice"
                class="ml-1 text-xs px-1 rounded bg-yellow-800"
                >{{ t(":choice") }}</span
              >
            </div>
            <div class="text-xs text-gray-500">
              {{ b.where }} · {{ b.source }}
            </div>
            <div v-if="b.oneOf" class="text-xs text-gray-400">
              {{ t(":pick_unknown") }}
            </div>
            <div
              v-if="labels.note(b.status)"
              class="text-xs text-gray-400"
              :title="labels.note(b.status)?.hint"
            >
              {{ labels.note(b.status)?.label }} ·
              {{ labels.note(b.status)?.hint }}
            </div>
            <div
              v-if="b.goBack"
              class="text-xs"
              :class="STATUS_CLASS[b.status]"
            >
              {{ t(":still_reachable", [b.goBack]) }}
            </div>
          </div>
          <span
            v-if="b.confirm"
            class="text-xs text-gray-500"
            :title="t(`:confirm_${b.confirm}`)"
            >{{ t(`:badge_${b.confirm}`) }}</span
          >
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
// Buffs view: totals, then the permanent rewards by act, plus the unassigned block.
// Open state is local and keyed by act id; a finished act starts closed when the
// setting says so.
// Origin: written for this fork (quest tracker Phase 3); layout ported from the
// spike mockup.
// Read notes/quest-tracker/SOURCES.md before updating.
import { reactive } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { BuffActVm, QuestView } from "../view/types";
import QtTotals from "./QtTotals.vue";
import { STATUS_CLASS, STATUS_ICON, useBuffLabels } from "./use-labels";

const props = defineProps<{ view: QuestView; collapseFinished: boolean }>();
const emit = defineEmits<{
  // Call signatures: Vue 3.2 does not read the named-tuple form.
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
</script>
