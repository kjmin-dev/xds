<script setup lang="ts">
// Keyboard-first modal command search palette (`Cmd+K` / `Ctrl+K`) for pointer clients. The focus
// goes to its field and stays inside, and returns to where it was when it closes.
import { search } from "@acme/tokens/icons";
import {
  COMMAND_PALETTE_PARTS,
  type CommandPaletteBaseProps,
  captureFocusOrigin,
  commandIndexMap,
  commandPaletteKey,
  commandPaletteOptions,
  filterCommands,
  firstEnabledCommandIndex,
  focusPaletteField,
  groupCommands,
  keepComposedEscape,
  pointerMoved,
  revealCommand,
  rootPart,
  trackPointerFocus,
  createQueryTeller,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from "vue";
import Icon from "./Icon.vue";
import Kbd from "./Kbd.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";

export type { CommandPaletteItem } from "@acme/ui-core";
export type CommandPaletteProps = CommandPaletteBaseProps;

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<CommandPaletteProps>(), {
  shortcut: true,
  // Vue reads a missing boolean as false.
  filter: true,
});
const emit = defineEmits<{
  openChange: [open: boolean];
  select: [id: string];
  /**
   * What is in the field each time the person types, and "" as the palette opens again, where
   * its field is empty.
   */
  queryChange: [query: string];
}>();

const labels = useLabels();
const query = ref("");
const tellQuery = createQueryTeller();
const setQuery = (next: string) => {
  query.value = next;
  tellQuery(next, (typed) => emit("queryChange", typed));
};
const activeIndex = ref(0);
const listId = useId();
const id = useId();
const inputEl = useTemplateRef<HTMLInputElement>("inputEl");
const surface = useTemplateRef<HTMLDivElement>("surface");
let opener: HTMLElement | null = null;

const emptyText = computed(() =>
  props.loading ? labels.value.stateLoading : (props.empty ?? labels.value.noMatches),
);
const filtered = computed(() =>
  props.open ? filterCommands(props.commands, props.filter ? query.value : "") : [],
);
const groups = computed(() => (props.open ? groupCommands(filtered.value) : []));
const indexByItem = computed(() => commandIndexMap(filtered.value));
const clampedActive = computed(() => {
  const items = filtered.value;
  if (
    activeIndex.value >= 0 &&
    activeIndex.value < items.length &&
    !items[activeIndex.value]?.disabled
  ) {
    return activeIndex.value;
  }
  return firstEnabledCommandIndex(items);
});
const activeItem = computed(() =>
  clampedActive.value >= 0 ? filtered.value[clampedActive.value] : undefined,
);

const onGlobalKey = (event: KeyboardEvent) => {
  if (!props.shortcut) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    emit("openChange", !props.open);
  }
};

onMounted(() => window.addEventListener("keydown", onGlobalKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onGlobalKey));

onMounted(() => trackPointerFocus());
watch(
  () => props.open,
  (isOpen) => {
    if (!isOpen) return;
    opener = captureFocusOrigin(surface.value);
    setQuery("");
    activeIndex.value = firstEnabledCommandIndex(props.commands);
  },
  { flush: "sync" },
);
const service = useMachine(
  dialog.machine,
  computed(() => ({
    id,
    ...commandPaletteOptions({
      open: props.open,
      label: props.label,
      onOpenChange: (open) => emit("openChange", open),
    }),
    initialFocusEl: () => inputEl.value,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  })),
);
const api = computed(() => dialog.connect(service, normalizeProps));
watch(
  () => api.value.open,
  (isOpen, _, onCleanup) => {
    if (isOpen) onCleanup(keepComposedEscape());
  },
  // Once it is drawn, which no server does.
  { flush: "post" },
);
// The portal draws the field a step after the palette opens, so this waits for the field.
watch(
  inputEl,
  (field, _, onCleanup) => {
    if (field) onCleanup(focusPaletteField(field, () => opener));
  },
  { flush: "post" },
);

const choose = (id: string) => {
  emit("select", id);
  emit("openChange", false);
};

const onKeyDown = (event: KeyboardEvent) => {
  const action = commandPaletteKey(event, filtered.value, clampedActive.value);
  if (!action) return;
  event.preventDefault();
  if (action.type === "choose") {
    choose(action.id);
    return;
  }
  activeIndex.value = action.index;
  revealCommand(listId, filtered.value[action.index]?.id);
  // The field names the highlighted command to assistive technology.
  inputEl.value?.focus();
};
</script>

<template>
  <Portal v-if="api.open">
    <div v-bind="$attrs" :class="rootPart('CommandPalette')">
      <div v-bind="api.getBackdropProps()" :class="COMMAND_PALETTE_PARTS.backdrop" />
      <div v-bind="api.getPositionerProps()" :class="COMMAND_PALETTE_PARTS.positioner">
        <div
          v-bind="api.getContentProps()"
          ref="surface"
          :class="COMMAND_PALETTE_PARTS.surface"
          @keydown="onKeyDown"
        >
          <div :class="COMMAND_PALETTE_PARTS.search">
            <Icon :icon="search" size="sm" />
            <input
              ref="inputEl"
              type="text"
              role="combobox"
              aria-expanded="true"
              :aria-controls="listId"
              :aria-activedescendant="activeItem ? `${listId}-${activeItem.id}` : undefined"
              :aria-label="label"
              :class="COMMAND_PALETTE_PARTS.input"
              :placeholder="placeholder"
              :value="query"
              @input="
                setQuery(($event.target as HTMLInputElement).value);
                activeIndex = 0;
                revealCommand(listId);
              "
            />
          </div>
          <div
            :id="listId"
            role="listbox"
            :aria-label="label"
            :aria-busy="loading || undefined"
            :class="COMMAND_PALETTE_PARTS.list"
          >
            <div v-if="filtered.length === 0" :class="COMMAND_PALETTE_PARTS.empty">
              {{ emptyText }}
            </div>
            <template v-else>
              <div
                v-for="group in groups"
                :key="group.label ?? '__ungrouped'"
                :role="group.label ? 'group' : undefined"
                :aria-label="group.label"
                :class="COMMAND_PALETTE_PARTS.group"
              >
                <div v-if="group.label" :class="COMMAND_PALETTE_PARTS.groupLabel">
                  {{ group.label }}
                </div>
                <!-- No tab stop: the arrow keys reach it, from the field. -->
                <button
                  v-for="item in group.items"
                  :key="item.id"
                  :id="`${listId}-${item.id}`"
                  type="button"
                  role="option"
                  tabindex="-1"
                  :aria-selected="indexByItem.get(item) === clampedActive"
                  :aria-disabled="item.disabled || undefined"
                  :data-active="indexByItem.get(item) === clampedActive ? 'true' : undefined"
                  :class="COMMAND_PALETTE_PARTS.item"
                  @mousemove="
                    !item.disabled &&
                    pointerMoved($event) &&
                    (activeIndex = indexByItem.get(item) ?? -1)
                  "
                  @click="!item.disabled && choose(item.id)"
                >
                  <span :class="COMMAND_PALETTE_PARTS.itemText">
                    <span :class="COMMAND_PALETTE_PARTS.itemLabel">{{ item.label }}</span>
                    <span v-if="item.description" :class="COMMAND_PALETTE_PARTS.itemDescription">
                      {{ item.description }}
                    </span>
                  </span>
                  <Kbd v-if="item.shortcut" :label="item.shortcut" />
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </Portal>
</template>
