<template>
  <Widget :config="config" move-handles="corners" :inline-edit="false">
    <div
      v-if="isOnlyCopy"
      class="widget-default-style text-gray-100 text-sm"
      style="width: 23rem"
    >
      <div v-if="error" class="p-3 text-red-400">{{ error }}</div>
      <div v-else-if="!view" class="p-3 text-gray-400">{{ t(":loading") }}</div>
      <template v-else>
        <QtHeader
          :view="view"
          :view-id="viewId"
          @select="select"
          @pin="(n) => session?.pin(n)"
          @set-view="setView"
        />
        <QtCompact v-if="viewId === 'compact'" :view="view" />
        <QtBuffs
          v-else-if="viewId === 'buffs'"
          :view="view"
          :collapse-finished="config.collapseFinished"
          @assign="assign"
        />
        <QtGuide
          v-else
          :view="view"
          :tab="config.guideTab"
          :collapse-finished="config.collapseFinished"
          @tick="tick"
          @toggle-quest="toggleQuest"
          @assign="assign"
          @accept-jump="acceptJump"
          @undo="session?.undo()"
          @set-tab="setTab"
        />
      </template>
    </div>
  </Widget>
</template>

<script lang="ts">
// Quest tracker widget shell: owns the session, wires the log feed and hotkeys to it.
// Origin: written for this fork (PHASE_3_WIDGET plan, Task 5); structure follows
// expedition-check/WidgetExpedition.vue.
// Read notes/quest-tracker/SOURCES.md before updating.
import type { WidgetSpec } from "../overlay/interfaces";

export default {
  widget: {
    type: "quest-tracker",
    instances: "multi",
    trNameKey: "quest_tracker.name",
  } satisfies WidgetSpec,
};
</script>

<script setup lang="ts">
import {
  inject,
  nextTick,
  onMounted,
  onUnmounted,
  shallowRef,
  watch,
  ref,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import { pushHostConfig } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import type { WidgetManager } from "../overlay/interfaces";
import Widget from "../overlay/Widget.vue";
import { keepOneCopy } from "../overlay/keep-one-copy";
import { fillDefaults, type QuestTrackerWidget } from "./widget";
import { createSession, type QuestTrackerSession } from "./session";
import { browserFetchJson } from "./data/load";
import { buildView } from "./view/build";
import type { QuestView, ViewId } from "./view/types";
import QtHeader from "./components/QtHeader.vue";
import QtCompact from "./components/QtCompact.vue";
import QtBuffs from "./components/QtBuffs.vue";
import QtGuide from "./components/QtGuide.vue";

const props = defineProps<{
  config: QuestTrackerWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("quest_tracker");

const VIEW_ORDER: ViewId[] = ["compact", "buffs", "guide"];

const view = shallowRef<QuestView | null>(null);
const viewId = ref<ViewId>("compact");
const session = shallowRef<QuestTrackerSession | null>(null);
const error = ref<string | null>(null);

// Template handlers, so outside the `if` below. Actions name the character the view
// shows, so a click lands on the one on screen. They only fire from the views, which
// exist only for the one copy.
function select(name: string) {
  props.config.selected = name; // the config watch rebuilds the view
}
function setView(id: ViewId) {
  viewId.value = id; // not saved: each start begins at `defaultView`
}
function setTab(tab: QuestTrackerWidget["guideTab"]) {
  props.config.guideTab = tab;
}
function tick(id: string) {
  const n = view.value?.character;
  if (n) session.value?.tickObjective(n, id);
}
function toggleQuest(id: string) {
  const n = view.value?.character;
  if (n) session.value?.toggleQuestDone(n, id);
}
function assign(key: string, buffId: string) {
  const n = view.value?.character;
  if (n) session.value?.assign(n, key, buffId);
}
function acceptJump() {
  const n = view.value?.character;
  if (n) session.value?.acceptJump(n);
}

// A second copy removes itself and must do nothing else: no data load, no listener,
// no host push ("off means no cost").
const isOnlyCopy = keepOneCopy(props.config, wm);

if (isOnlyCopy) {
  const freshlyCreated = props.config.wmFlags[0] === "uninitialized";
  // Always, not only when new: fields added in later versions must exist on old configs.
  fillDefaults(props.config);
  viewId.value = props.config.defaultView;
  props.config.wmFlags = [];
  if (freshlyCreated) {
    wm.show(props.config.wmId);
    // Main reads the client log only while a quest-tracker widget exists, and is told
    // about the config only at startup and on Save, so a new widget has to push it.
    // Deferred so the fills above are in the config getConfigForHost() reads.
    onMounted(() => {
      nextTick(() => pushHostConfig());
    });
  }

  const clientId = crypto.randomUUID();
  let disposed = false;
  const listeners: AbortController[] = [];

  function rebuild() {
    const s = session.value;
    if (!s) return;
    view.value = buildView(s.engine, s.index, {
      // Written by `select` below; saved, so the choice survives a restart (decision 4).
      selected: props.config.selected,
      forgotten: props.config.forgotten,
      settings: {
        showOptional: props.config.showOptional,
        showLeague: props.config.showLeague,
        collapseFinished: props.config.collapseFinished,
      },
    });
  }

  function onAction(target: string) {
    const s = session.value;
    if (!s) return;
    if (target === "quest-tracker:cycle-view") {
      viewId.value =
        VIEW_ORDER[(VIEW_ORDER.indexOf(viewId.value) + 1) % VIEW_ORDER.length];
    } else if (target === "quest-tracker:tick-next") {
      // The view already applies the marker position and the optional/league filters.
      const name = view.value?.character;
      const next = view.value?.compact.next;
      if (name && next) s.tickObjective(name, next.id);
    } else if (target === "quest-tracker:undo") {
      s.undo();
    }
  }

  onMounted(() => {
    createSession(
      browserFetchJson,
      {
        overrides: props.config.overrides,
        requestResync: () =>
          Host.sendEvent({
            name: "CLIENT->MAIN::quest-log-resync",
            payload: { clientId },
          }),
        save: ({ overrides, known }) => {
          // The session's own clone, as-is: it compares its last save by JSON string,
          // so writing the same object back is what stops a save -> reload loop.
          props.config.overrides = overrides;
          // Union, existing names first. A replay while `replaying`, or after a log
          // reset, can carry only part of the history; it must not shrink the list
          // Settings shows.
          props.config.known = [
            ...props.config.known,
            ...known.filter((n) => !props.config.known.includes(n)),
          ];
        },
        onChange: rebuild,
      },
      clientId,
    ).then(
      (s) => {
        if (disposed) return;
        session.value = s;
        // Listeners only now: before the data loads there is nothing to feed.
        listeners.push(
          Host.onEvent("MAIN->CLIENT::quest-log", (m) => s.handle(m)),
          Host.onEvent("MAIN->CLIENT::widget-action", (e) =>
            onAction(e.target),
          ),
        );
        s.start();
        rebuild();
      },
      // then(a, b), not .catch(): only a failed load is a load error; an exception
      // thrown in the success body must not be relabelled as one.
      (e: unknown) => {
        if (disposed) return;
        error.value = t(":load_error", [
          e instanceof Error ? e.message : String(e),
        ]);
      },
    );
  });

  watch(
    () => props.config.overrides,
    (o) => session.value?.externalOverrides(o),
    { deep: true },
  );
  watch(
    () => [
      props.config.selected,
      props.config.forgotten,
      props.config.showOptional,
      props.config.showLeague,
      props.config.collapseFinished,
    ],
    rebuild,
    { deep: true },
  );

  onUnmounted(() => {
    disposed = true;
    for (const c of listeners) c.abort();
    session.value = null;
    // Main stops reading the log once no quest-tracker widget is left in the config.
    pushHostConfig();
  });
}

defineExpose({ view, viewId, session, error });
</script>
