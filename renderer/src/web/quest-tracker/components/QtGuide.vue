<template>
  <div class="py-1">
    <div class="flex gap-1 px-2 pb-1">
      <button
        v-for="g in TABS"
        :key="g"
        class="px-2 rounded"
        :class="tab === g ? 'bg-gray-600' : 'text-gray-400'"
        @click="emit('setTab', g)"
      >
        {{ t(":tab." + g) }}
      </button>
    </div>

    <div
      v-if="jumpBanner"
      class="mx-2 mb-1 px-2 py-1 rounded bg-yellow-900/50 border border-yellow-700 text-xs flex items-center gap-2"
    >
      <template v-if="jumpBanner.kind === 'offer'">
        <span>{{ t(":jump", [jumpBanner.count]) }}</span>
        <button class="px-1 rounded bg-gray-700" @click="emit('acceptJump')">
          {{ t(":yes") }}
        </button>
        <button class="px-1 rounded bg-gray-700" @click="emit('dismissJump')">
          {{ t(":dismiss") }}
        </button>
      </template>
      <template v-else>
        <span>{{ t(":jump_done", [jumpBanner.count]) }}</span>
        <button class="px-1 rounded bg-gray-700" @click="emit('undo')">
          {{ t(":undo") }}
        </button>
      </template>
    </div>

    <div v-if="tab === 'route'">
      <div
        v-for="z in view.route.zones"
        :key="z.id"
        class="px-2 py-0.5"
        :class="{ 'opacity-50': z.state === 'done' }"
      >
        <div
          class="font-semibold"
          :class="{ 'text-yellow-300': z.state === 'here' }"
        >
          {{ z.state === "here" ? "📍" : z.state === "done" ? "✔" : "○" }}
          {{ z.name }}
          <span
            v-if="z.level != null"
            class="text-xs text-gray-500 font-normal"
            >{{ t(":lv", [z.level]) }}</span
          >
        </div>
        <label
          v-for="o in z.objectives"
          :key="o.id"
          class="pl-5 flex gap-2 cursor-pointer"
        >
          <input
            type="checkbox"
            :checked="o.done"
            @change="emit('tick', o.id)"
          />
          <span :class="{ 'line-through text-gray-500': o.done }">{{
            o.text
          }}</span>
          <span
            v-for="b in o.buffs"
            :key="b.id"
            class="text-yellow-300 text-xs self-center"
            >{{ labels.text(b) }}</span
          >
          <span v-if="o.optional" class="text-gray-500 text-xs self-center">{{
            t(":optional")
          }}</span>
          <span v-if="o.league" class="text-gray-500 text-xs self-center">{{
            t(":league")
          }}</span>
        </label>
      </div>
    </div>

    <div v-else-if="tab === 'quests'">
      <div v-for="q in view.quests" :key="q.id" class="px-2 py-0.5">
        <label class="flex gap-2 cursor-pointer">
          <input
            type="checkbox"
            :checked="q.status === 'done'"
            :disabled="q.confirm === 'log'"
            :title="q.confirm === 'log' ? t(':quest_done_log') : ''"
            @change="emit('toggleQuest', q.id)"
          />
          <span
            class="flex-1"
            :class="{ 'text-gray-500': q.status === 'done' }"
            >{{ q.name }}</span
          >
          <span
            class="text-xs px-1 rounded"
            :class="WORTH_CLASS[q.worth] ?? 'bg-gray-600'"
            :title="q.worthReason ?? ''"
            >{{ t(":worth." + q.worth) }}</span
          >
        </label>
        <div v-if="q.status === 'unknown'" class="pl-6 text-xs text-gray-400">
          {{ t(":unknown_tick") }}
        </div>
      </div>
    </div>

    <QtBuffs
      v-else
      :view="view"
      :collapse-finished="collapseFinished"
      @assign="(k, b) => emit('assign', k, b)"
    />
  </div>
</template>

<script setup lang="ts">
// Full guide view: tabs for the route (tickable objectives), the quests (worth badge,
// done checkbox) and the buffs (the same list as the Buffs view).
// Origin: written for this fork (PHASE_3_WIDGET plan, Task 6); layout ported from the
// spike mockup.
// Read notes/quest-tracker/SOURCES.md before updating.
import { useI18nNs } from "@/web/i18n";
import type { JumpBanner } from "../view/jump-banner";
import type { QuestView } from "../view/types";
import QtBuffs from "./QtBuffs.vue";
import { useBuffLabels } from "./use-labels";

type Tab = "route" | "quests" | "buffs";

defineProps<{
  view: QuestView;
  tab: Tab;
  collapseFinished: boolean;
  // What the banner shows; decided by the widget (see view/jump-banner.ts).
  jumpBanner: JumpBanner;
}>();
const emit = defineEmits<{
  // Call signatures: Vue 3.2 does not read the named-tuple form.
  // tick carries an objective id, toggleQuest a quest id.
  (e: "tick" | "toggleQuest", id: string): void;
  (e: "assign", key: string, buffId: string): void;
  (e: "acceptJump" | "dismissJump" | "undo"): void;
  (e: "setTab", tab: Tab): void;
}>();
const { t } = useI18nNs("quest_tracker");
const labels = useBuffLabels();
const TABS: Tab[] = ["route", "quests", "buffs"];
// Keyed by the worth values in quests.json; an unknown one falls back to grey.
const WORTH_CLASS: Record<string, string> = {
  yes: "bg-green-800",
  optional: "bg-gray-600",
  no: "bg-gray-800 text-gray-500",
};
</script>
