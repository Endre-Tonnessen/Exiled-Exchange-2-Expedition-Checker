<!--
  SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
  SPDX-License-Identifier: MIT
  tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
-->
<template>
  <div ref="root" class="flex flex-col gap-1">
    <!-- Always here, for screen readers: one that comes with its text is not read out. -->
    <div role="status" class="sr-only">{{ message }}</div>
    <!-- Sharing takes the row's place. Unlike the name field it stays when it is left: the
         player goes to Discord to copy the text. -->
    <div
      v-if="box"
      class="flex flex-col gap-1"
      @keydown.esc.stop.prevent="closeBox"
    >
      <label for="rune-share" class="text-xs text-gray-200">{{
        t(box === "import" ? ":share_paste_label" : ":share_yours")
      }}</label>
      <!-- No maxlength, which would cut a long paste without a word. -->
      <textarea
        id="rune-share"
        ref="area"
        rows="9"
        spellcheck="false"
        class="w-full select-text rounded bg-gray-900 p-1.5 font-mono text-xs"
        :readonly="box === 'share'"
        :value="box === 'share' ? shareText : pasted"
        @input="paste"
      />
      <div class="bar">
        <button
          v-if="box === 'import'"
          type="button"
          class="ok"
          @click="importPasted"
        >
          {{ t(":preset_import") }}
        </button>
        <button type="button" class="btn" @click="closeBox">
          {{ t(box === "import" ? ":preset_cancel" : ":preset_close") }}
        </button>
        <span class="note said" aria-hidden="true">{{ message }}</span>
      </div>
    </div>
    <!-- The name is typed in the row itself: Electron has no prompt(). A press on the row
         beside the field, or on its label, must not count as leaving the field. -->
    <div
      v-else-if="typing"
      class="bar"
      @focusout="leave"
      @mousedown.self.prevent
    >
      <label @mousedown.self.prevent>
        {{ t(":preset_name") }}
        <input
          ref="field"
          v-model="typing.name"
          class="select-text rounded bg-gray-900 px-1"
          @keydown.enter="finish()"
          @keydown.esc.stop.prevent="stopTyping"
        />
      </label>
      <button type="button" class="ok" @click="finish()">
        {{ t(":preset_ok") }}
      </button>
      <button type="button" class="btn" @click="stopTyping">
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
      <button type="button" class="btn" @click="stopAsking">
        {{ t(":preset_no") }}
      </button>
    </div>
    <div v-else class="bar" @click.capture="forget">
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
      <span class="ml-auto flex gap-[0.3125rem]">
        <button
          type="button"
          class="btn"
          :disabled="presets.locked"
          @click="share"
        >
          {{ t(":preset_share") }}
        </button>
        <button
          type="button"
          class="btn"
          :disabled="presets.locked"
          @click="openImport"
        >
          {{ t(":preset_import") }}
        </button>
      </span>
    </div>
    <div v-if="!box && message" class="note text-xs" aria-hidden="true">
      {{ message }}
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
import { computed, nextTick, ref, shallowRef } from "vue";
import { useI18nNs } from "@/web/i18n";
import type { Config } from "@/web/Config";
import PresetMenu from "./PresetMenu.vue";
import {
  addImported,
  cleanName,
  createPreset,
  deletePreset,
  nameProblem,
  readPresets,
  renamePreset,
  resetPreset,
  resolvePreset,
} from "./rune-presets";
import { formatShare, parseShare } from "./rune-share";
import type { RuneRatingsFile } from "./rune-value";

const props = defineProps<{
  config: Config;
  file: RuneRatingsFile;
  /** the ids of the runes the game has now */
  runes: string[];
}>();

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
const root = ref<HTMLElement | null>(null);
const field = ref<HTMLInputElement | null>(null);

function type(mode: "new" | "rename") {
  const name = mode === "rename" ? presets.value.active! : "";
  typing.value = { mode, name, problem: null };
  nextTick(() => field.value?.focus());
}

/** The focus goes with whatever was open: without this the next Tab starts at the window's top. */
function backToRow() {
  nextTick(() => {
    if (document.activeElement === document.body)
      root.value?.querySelector("select")?.focus();
  });
}

function stopTyping() {
  typing.value = null;
  backToRow();
}

function stopAsking() {
  asking.value = null;
  backToRow();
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
  // Not when leaving: the focus is on its way to what was clicked.
  if (!leaving) backToRow();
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
  stopAsking();
}

const box = ref<"import" | "share" | null>(null);
const pasted = ref("");
const area = ref<HTMLTextAreaElement | null>(null);
/** Computed, so that the shown text follows a rune that is dragged under it. */
const shareText = computed(() =>
  formatShare(
    presets.value.active ?? "Default",
    resolvePreset(props.config.runePresets, props.file),
  ),
);

/** What was last said, and about which preset: beside another one it would mislead. */
const note = shallowRef<{ preset: string | null; text: string } | null>(null);
const message = computed(() =>
  note.value && note.value.preset === presets.value.active
    ? note.value.text
    : "",
);

function say(text: string) {
  note.value = { preset: presets.value.active, text };
}

function forget(e: Event) {
  if ((e.target as Element).closest("button")) note.value = null;
}

let copies = 0;

async function share() {
  const copy = ++copies;
  const preset = presets.value.active;
  // The answer may take a while. By then the player may have pressed Share again, chosen
  // another preset, opened something or been told something else.
  const late = () =>
    copy !== copies ||
    preset !== presets.value.active ||
    Boolean(box.value || typing.value || asking.value || note.value);
  note.value = null;
  try {
    // Also throws where there is no clipboard at all.
    await navigator.clipboard.writeText(shareText.value);
    if (!late()) say(t(":share_copied"));
  } catch {
    if (late()) return;
    box.value = "share";
    say(t(":share_copy_hint"));
    nextTick(() => {
      area.value?.focus();
      area.value?.select();
    });
  }
}

function openImport() {
  box.value = "import";
  nextTick(() => area.value?.focus());
}

function closeBox() {
  box.value = null;
  pasted.value = "";
  note.value = null;
  backToRow();
}

// The browser pastes by itself: the app never reads the clipboard.
function paste(e: Event) {
  if (box.value !== "import") return;
  pasted.value = (e.target as HTMLTextAreaElement).value;
  note.value = null;
}

const SHARE_ERRORS = {
  "not-a-preset": ":share_not_a_preset",
  "newer": ":share_newer",
  "empty": ":share_empty",
  "too-long": ":share_too_long",
};
const MAX_LISTED = 5;

function importPasted() {
  const result = parseShare(
    pasted.value,
    props.runes,
    props.file.renamed ?? {},
  );
  if (!result.ok) {
    say(t(SHARE_ERRORS[result.error]));
    return;
  }
  props.config.runePresets = addImported(
    props.config.runePresets,
    result.name,
    result.groups,
  );
  closeBox();
  // The stored name: it may have got a number.
  const lines = [t(":share_imported", [presets.value.active])];
  const { skipped } = result;
  if (skipped.length > MAX_LISTED) {
    const listed = skipped.slice(0, MAX_LISTED).join(", ");
    lines.push(t(":share_skipped_more", [listed, skipped.length - MAX_LISTED]));
  } else if (skipped.length) {
    lines.push(t(":share_skipped", [skipped.join(", ")]));
  }
  say(lines.join(" "));
}
</script>

<style scoped lang="postcss">
/* One line at the usual size: without the box open the tab has no room for a second one. */
.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3125rem;
  min-height: 1.75rem;
}
.note {
  overflow-wrap: anywhere;
  color: theme("colors.yellow.400");
}
.said {
  flex: 1;
  min-width: 0;
  font-size: 0.75rem;
  line-height: 1rem;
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
