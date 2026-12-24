<script setup lang="ts">
import { search } from "@acme/tokens/icons";
import {
  COMMAND_PALETTE_PARTS,
  type CommandPaletteBaseProps,
  commandIndexMap,
  filterCommands,
  firstEnabledCommandIndex,
  groupCommands,
  isCompositionKey,
  lastEnabledCommandIndex,
  nextEnabledCommandIndex,
  rootPart,
} from "@acme/ui-core";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import Icon from "./Icon.vue";
import Kbd from "./Kbd.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";

export type { CommandPaletteItem } from "@acme/ui-core";
export type CommandPaletteProps = CommandPaletteBaseProps;

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<CommandPaletteProps>(), {
  shortcut: true,
});
const emit = defineEmits<{
  openChange: [open: boolean];
  select: [id: string];
}>();

const labels = useLabels();
const query = ref("");
const activeIndex = ref(0);
const listId = useId();
const inputEl = useTemplateRef<HTMLInputElement>("inputEl");

const emptyText = computed(() => props.empty ?? labels.value.noMatches);
const filtered = computed(() => (props.open ? filterCommands(props.commands, query.value) : []));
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

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return;
    query.value = "";
    activeIndex.value = firstEnabledCommandIndex(props.commands);
    await nextTick();
    inputEl.value?.focus();
  },
);

const choose = (id: string) => {
  emit("select", id);
  emit("openChange", false);
};

const onInputKeyDown = (event: KeyboardEvent) => {
  if (isCompositionKey(event)) return;
  const items = filtered.value;
  const current = clampedActive.value;
  if (event.key === "Escape") {
    event.preventDefault();
    emit("openChange", false);
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex.value = nextEnabledCommandIndex(items, current, 1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex.value = nextEnabledCommandIndex(items, current, -1);
  } else if (event.key === "Home") {
    event.preventDefault();
    activeIndex.value = firstEnabledCommandIndex(items);
  } else if (event.key === "End") {
    event.preventDefault();
    activeIndex.value = lastEnabledCommandIndex(items);
  } else if (event.key === "Enter" && current >= 0) {
    const target = items[current];
    if (target && !target.disabled) {
      event.preventDefault();
      choose(target.id);
    }
  }
};
</script>

<template>
  <Portal v-if="open">
    <div v-bind="$attrs" :class="rootPart('CommandPalette')">
      <div
        :class="COMMAND_PALETTE_PARTS.backdrop"
        aria-hidden="true"
        @click="emit('openChange', false)"
      />
      <div :class="COMMAND_PALETTE_PARTS.positioner">
        <div
          role="dialog"
          aria-modal="true"
          :aria-label="label"
          :class="COMMAND_PALETTE_PARTS.surface"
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
                query = ($event.target as HTMLInputElement).value;
                activeIndex = 0;
              "
              @keydown="onInputKeyDown"
            />
          </div>
          <div :id="listId" role="listbox" :aria-label="label" :class="COMMAND_PALETTE_PARTS.list">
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
                <button
                  v-for="item in group.items"
                  :key="item.id"
                  :id="`${listId}-${item.id}`"
                  type="button"
                  role="option"
                  :aria-selected="indexByItem.get(item) === clampedActive"
                  :aria-disabled="item.disabled || undefined"
                  :data-active="indexByItem.get(item) === clampedActive ? 'true' : undefined"
                  :class="COMMAND_PALETTE_PARTS.item"
                  @mouseenter="!item.disabled && (activeIndex = indexByItem.get(item) ?? -1)"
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
