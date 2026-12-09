<template>
  <Widget :config="config" move-handles="corners" :inline-edit="false">
    <div
      v-if="isOnlyCopy"
      class="widget-default-style text-gray-100 text-sm"
      :style="{ width: '23rem', background: panelBg ?? undefined }"
    >
      <div v-if="error" class="p-3 text-red-400">{{ error }}</div>
      <div v-else-if="!view" class="p-3 text-gray-400">{{ t(":loading") }}</div>
      <template v-else>
        <QtHeader
          :view="view"
          :view-id="viewId"
          :undo-title="undoTitle"
          @select="select"
          @pin="(n) => current?.pin(n)"
          @set-view="setView"
          @undo="undo"
        />
        <!-- Only the body scrolls: the header, view switch and dev strip stay in reach
             when the Full guide is taller than the screen. -->
        <div class="overflow-y-auto" style="max-height: 70vh">
          <div
            v-if="!view.character && logHint"
            class="px-2 py-1 text-xs text-gray-400"
          >
            {{ t(":" + logHint) }}
          </div>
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
            :jump-banner="jumpBannerVm"
            @accept-jump="acceptJump"
            @dismiss-jump="dismissJump"
            @undo="undo"
            @set-tab="setTab"
          />
        </div>
        <QtDevStrip
          v-if="devSession && player"
          :scenarios="DEV_SCENARIOS"
          :scenario-id="devScenarioId"
          :pos="devPos"
          :total="player.total"
          :recent="devRecent"
          :drift="devDrift"
          @pick="(id) => devApi?.pick(id)"
          @move="(m) => devApi?.move(m)"
        />
      </template>
    </div>
  </Widget>
</template>

<script lang="ts">
// Quest tracker widget shell: owns the session, wires the log feed and hotkeys to it.
// Origin: written for this fork (quest tracker Phase 3); structure follows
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
  computed,
} from "vue";
import { useI18nNs } from "@/web/i18n";
import { pushHostConfig } from "@/web/Config";
import { Host } from "@/web/background/IPC";
import type { WidgetManager } from "../overlay/interfaces";
import Widget from "../overlay/Widget.vue";
import { keepOneCopy } from "../overlay/keep-one-copy";
import {
  fillDefaults,
  panelBackground,
  visibilityFlags,
  type QuestTrackerWidget,
} from "./widget";
import {
  createSession,
  QuestTrackerSession,
  type SessionDeps,
} from "./session";
import { DEV_SCENARIOS } from "./dev/scenarios";
import { ScenarioPlayer } from "./dev/player";
import { describeEvent, summariseDrift } from "./dev/summary";
import { browserFetchJson } from "./data/load";
import { buildView } from "./view/build";
import type { QuestView, ViewId } from "./view/types";
import { selectionFor } from "./view/header";
import { undoLabel } from "./view/undo-label";
import { useBuffLabels } from "./components/use-labels";
import { jumpBanner, reconcileJumpUi, type JumpUi } from "./view/jump-banner";
import { mergeKnown } from "./settings-edit";
import type { QuestLogStatus } from "@ipc/quest-log";
import QtHeader from "./components/QtHeader.vue";
import QtCompact from "./components/QtCompact.vue";
import QtBuffs from "./components/QtBuffs.vue";
import QtGuide from "./components/QtGuide.vue";
import QtDevStrip from "./components/QtDevStrip.vue";

const props = defineProps<{
  config: QuestTrackerWidget;
}>();

const wm = inject<WidgetManager>("wm")!;
const { t } = useI18nNs("quest_tracker");
const labels = useBuffLabels();

const VIEW_ORDER: ViewId[] = ["compact", "buffs", "guide"];

const view = shallowRef<QuestView | null>(null);
const viewId = ref<ViewId>("compact");
const session = shallowRef<QuestTrackerSession | null>(null);
// The undo button's tooltip; set on every rebuild, since every action and undo ends in one.
const undoTitle = ref<string | null>(null);
const error = ref<string | null>(null);
// Dev mode (DECISIONS.md Phase 3, decision 8): a second session over a scenario player. It exists only while
// `config.dev` is on ("off means no cost"); the real session keeps running underneath, so
// leaving dev mode is instant.
const devSession = shallowRef<QuestTrackerSession | null>(null);
const player = shallowRef<ScenarioPlayer | null>(null);
const devScenarioId = ref(DEV_SCENARIOS[0].id);
// The player is a plain class, so the strip re-reads it when this changes.
const devTick = ref(0);
const devSelected = ref<string | null>(null);
// Filled in below, only for the one copy: the strip's handlers are template-level.
let devApi: {
  pick: (id: string) => void;
  move: (m: DevMove) => void;
} | null = null;
type DevMove = "back" | "step" | "toEnd" | "reset";
// Widget-only state of the Guide's jump banner; reconciled on every rebuild.
const jumpUi = ref<JumpUi>({ done: null, dismissed: null });
const jumpBannerVm = computed(() =>
  jumpBanner(
    view.value?.jump ?? null,
    view.value?.character ?? null,
    jumpUi.value,
  ),
);
// Why there is no character, when the log reader is the reason.
const logStatus = ref<QuestLogStatus>("off");
const logHint = computed(() =>
  logStatus.value === "off"
    ? "log_off"
    : logStatus.value === "no-file"
      ? "log_no_file"
      : null,
);
// What the views show and what actions go to.
const current = computed(() => devSession.value ?? session.value);
const devPos = computed(() => {
  return devTick.value >= 0 ? (player.value?.pos ?? 0) : 0;
});
const devRecent = computed(() => {
  if (devTick.value < 0) return [];
  return player.value?.recentEvents(20).map(describeEvent) ?? [];
});
const devDrift = computed(() => {
  if (devTick.value < 0) return [];
  return devSession.value
    ? summariseDrift(devSession.value.engine.drift())
    : [];
});

// Template handlers, so outside the `if` below. Actions name the character the view
// shows, so a click lands on the one on screen. They only fire from the views, which
// exist only for the one copy.
function select(name: string) {
  // Dev mode has its own, unsaved selection: its characters are scenario names and must
  // not overwrite the real saved one.
  // `selectionFor` stores null for the character being played, so the view follows play.
  const s = current.value;
  if (!s) return;
  const stored = selectionFor(s.engine, name);
  if (devSession.value) devSelected.value = stored;
  else props.config.selected = stored; // the config watch rebuilds the view
}
function setView(id: ViewId) {
  viewId.value = id; // not saved: each start begins at `defaultView`
}
function setTab(tab: QuestTrackerWidget["guideTab"]) {
  props.config.guideTab = tab;
}
// The "ticked N steps, undo" notice ends at the next action of any kind.
function endJumpNotice() {
  jumpUi.value = { ...jumpUi.value, done: null };
}
function tick(id: string) {
  const n = view.value?.character;
  endJumpNotice();
  if (n) current.value?.tickObjective(n, id);
}
function toggleQuest(id: string) {
  const n = view.value?.character;
  endJumpNotice();
  if (n) current.value?.toggleQuestDone(n, id);
}
function assign(key: string, buffId: string) {
  const n = view.value?.character;
  endJumpNotice();
  if (n) current.value?.assign(n, key, buffId);
}
// The header button and the jump notice's Undo both come here.
function undo() {
  endJumpNotice();
  current.value?.undo();
}
function acceptJump() {
  const n = view.value?.character;
  const count = view.value?.jump?.count;
  if (!n || count === undefined) return;
  current.value?.acceptJump(n); // pushes the undo entry the notice's Undo uses
  jumpUi.value = { ...jumpUi.value, done: { character: n, count } };
}
function dismissJump() {
  const count = view.value?.jump?.count;
  if (count !== undefined) jumpUi.value = { ...jumpUi.value, dismissed: count };
}

// A second copy removes itself and must do nothing else: no data load, no listener,
// no host push ("off means no cost").
const isOnlyCopy = keepOneCopy(props.config, wm);
const panelBg = computed(() =>
  panelBackground(wm.active.value, props.config.alwaysShow),
);

if (isOnlyCopy) {
  const freshlyCreated = props.config.wmFlags[0] === "uninitialized";
  // Always, not only when new: fields added in later versions must exist on old configs.
  fillDefaults(props.config);
  viewId.value = props.config.defaultView;
  // Off by default: hidden while the overlay is inactive. The hotkeys are global and
  // reach the mounted widget either way, so they still work while it is hidden.
  props.config.wmFlags = visibilityFlags(props.config.alwaysShow);
  watch(
    () => props.config.alwaysShow,
    (v) => {
      props.config.wmFlags = visibilityFlags(v);
    },
  );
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
    const s = current.value;
    if (!s) return;
    view.value = buildView(s.engine, s.index, {
      // Written by `select`: null follows whoever is playing, a name is a deliberate pick
      // of another character. Saved outside dev mode (so it survives a restart); dev mode
      // keeps its own unsaved one.
      selected: devSession.value ? devSelected.value : props.config.selected,
      forgotten: props.config.forgotten,
      settings: {
        showOptional: props.config.showOptional,
        showLeague: props.config.showLeague,
        collapseFinished: props.config.collapseFinished,
      },
    });
    logStatus.value = s.status;
    const top = s.undoTop();
    if (top) {
      const l = undoLabel(s.index, top, labels.lookup);
      undoTitle.value = t(":undo_tooltip", [t(":" + l.key, l.args)]);
    } else undoTitle.value = null;
    jumpUi.value = reconcileJumpUi(
      jumpUi.value,
      view.value.jump,
      view.value.character,
    );
  }

  function devReplay() {
    if (devSession.value && player.value) {
      devSession.value.replay(player.value.visibleLines());
      devTick.value++;
    }
  }

  function startDev(scenarioId: string) {
    const real = session.value;
    const scenario = DEV_SCENARIOS.find((x) => x.id === scenarioId);
    if (!real || !scenario) return;
    const data = real.index.data; // already loaded: dev mode never fetches
    const lines = scenario.build(data);
    devScenarioId.value = scenarioId;
    devSelected.value = null;
    player.value = new ScenarioPlayer(lines, real.index.speakers);
    if (!devSession.value) {
      const deps: SessionDeps = {
        data,
        overrides: {},
        requestResync: () => devReplay(),
        save: () => {}, // scenario ticks must never reach the real config
        onChange: rebuild,
      };
      devSession.value = new QuestTrackerSession(deps, "quest-tracker-dev");
    }
    devReplay();
  }

  function stopDev() {
    devSelected.value = null;
    devSession.value = null;
    player.value = null;
    rebuild();
  }

  devApi = {
    pick: startDev, // a new player at pos 0
    move: (m) => {
      player.value?.[m]();
      devReplay();
    },
  };

  function onAction(target: string) {
    const s = current.value;
    if (!s) return;
    if (target === "quest-tracker:cycle-view") {
      viewId.value =
        VIEW_ORDER[(VIEW_ORDER.indexOf(viewId.value) + 1) % VIEW_ORDER.length];
    } else if (target === "quest-tracker:tick-next") {
      // The view already applies the marker position and the optional/league filters.
      const name = view.value?.character;
      const next = view.value?.compact.next;
      // Ends the jump notice like the click paths do: its Undo would otherwise revert
      // this tick while the notice still says "jump".
      endJumpNotice();
      if (name && next) s.tickObjective(name, next.id);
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
          props.config.known = mergeKnown(props.config.known, known);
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
        if (props.config.dev) startDev(devScenarioId.value);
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
    () => props.config.dev,
    (on) => (on ? startDev(devScenarioId.value) : stopDev()),
  );
  watch(
    () => props.config.overrides,
    (o) => session.value?.externalOverrides(o),
    { deep: true },
  );
  watch(
    () => [
      props.config.selected,
      devSelected.value,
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
    devSession.value = null;
    player.value = null;
    // Main stops reading the log once no quest-tracker widget is left in the config.
    pushHostConfig();
  });
}

defineExpose({ view, viewId, session, error, devSession });
</script>
