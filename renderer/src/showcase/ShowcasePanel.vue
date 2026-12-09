<template>
  <!-- font-poe-sc and text-sm: what App.vue's #app gives every widget. -->
  <div class="p-4 inline-block text-sm font-poe-sc">
    <!-- Same wrapper as WidgetQuestTracker.vue, without its max-height: an image must not
         cut the view off. -->
    <div
      class="widget-default-style text-gray-100 text-sm"
      style="width: 23rem"
    >
      <div v-if="error" class="p-3 text-red-400">{{ error }}</div>
      <template v-else-if="view">
        <QtHeader
          :view="view"
          :view-id="viewId"
          :undo-title="null"
          @select="noop"
          @pin="noop"
          @set-view="noop"
          @undo="noop"
        />
        <!-- 60% of the widget's own cap (70vh of a 1080p screen), fixed in px so the screenshot
             window can be cropped to the panel; scrolled like the player would. -->
        <div ref="body" class="overflow-y-auto" style="max-height: 454px">
          <QtBuffs
            v-if="viewId === 'buffs'"
            :view="view"
            :collapse-finished="false"
          />
          <QtGuide
            v-else
            :view="view"
            tab="route"
            :collapse-finished="false"
            :jump-banner="null"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
// The quest tracker panel on the "showcase" dev scenario, as the widget shows it, for one
// view picked by `?view=buffs|guide`. Sets body[data-ready] once the view is on screen, so
// a screenshot can tell a finished page from a loading one.
// Origin: written for this fork (README revamp plan, Task 2); session setup follows
// WidgetQuestTracker.vue's dev mode.
import { nextTick, onMounted, ref, shallowRef } from "vue";
import { loadQuestData, browserFetchJson } from "@/web/quest-tracker/data/load";
import { QuestTrackerSession } from "@/web/quest-tracker/session";
import { DEV_SCENARIOS } from "@/web/quest-tracker/dev/scenarios";
import { buildView } from "@/web/quest-tracker/view/build";
import type { QuestView, ViewId } from "@/web/quest-tracker/view/types";
import QtHeader from "@/web/quest-tracker/components/QtHeader.vue";
import QtBuffs from "@/web/quest-tracker/components/QtBuffs.vue";
import QtGuide from "@/web/quest-tracker/components/QtGuide.vue";

const viewId: ViewId =
  new URLSearchParams(location.search).get("view") === "guide"
    ? "guide"
    : "buffs";
const view = shallowRef<QuestView | null>(null);
const error = ref<string | null>(null);
const body = ref<HTMLElement | null>(null);
const noop = () => {};

onMounted(async () => {
  try {
    const data = await loadQuestData(browserFetchJson);
    const session = new QuestTrackerSession(
      {
        data,
        overrides: {},
        requestResync: noop,
        save: noop,
        onChange: noop,
      },
      "quest-tracker-showcase",
    );
    session.replay(DEV_SCENARIOS.find((s) => s.id === "showcase")!.build(data));
    view.value = buildView(session.engine, session.index, {
      selected: null,
      forgotten: [],
      settings: {
        showOptional: true,
        showLeague: false,
        collapseFinished: false,
      },
    });
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
  await nextTick();
  // The Guide lists the act's finished zones first, so "here" sits below the fold; scroll
  // it a third of the way down, as the player would.
  const here = [...(body.value?.querySelectorAll("*") ?? [])].find((el) =>
    el.textContent?.trimStart().startsWith("📍"),
  ) as HTMLElement | undefined;
  if (body.value && here) {
    body.value.scrollTop =
      here.getBoundingClientRect().top -
      body.value.getBoundingClientRect().top -
      body.value.clientHeight / 3;
  }
  document.body.dataset.ready = "1";
});
</script>

<style lang="postcss">
@import url("@fortawesome/fontawesome-free/css/all.min.css");
@import url("../assets/font.css");
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  background: #2d3748;
}

/* Copied from overlay/Widget.vue, which this page doesn't load. */
.widget-default-style {
  @apply rounded;
  @apply bg-gray-900;
  box-shadow:
    0 1px 3px 0 rgba(0, 0, 0, 0.75),
    0 1px 2px 0 rgba(0, 0, 0, 0.75);
}
</style>
