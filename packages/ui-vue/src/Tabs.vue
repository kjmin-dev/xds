<script setup lang="ts" generic="Value extends string">
// Switches between views inside one screen. For two to four short modes a SegmentedControl is
// lighter; tabs are for more items, longer labels, or a row that may have to scroll.
//
// The selected tab is underlined as well as darker, so the choice does not depend on color.
// This is only the row: the app shows the view that matches `value`. The arrow keys move
// between tabs.
import {
  moveRovingFocus,
  observeTabIndicator,
  TAB_SELECTOR,
  type TabIndicatorObserver,
  type TabsBaseProps,
  tabStopIndex,
  tabsClass,
} from "@acme/ui-core";
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useControllable } from "./controlled.ts";
import Icon from "./Icon.vue";

export type TabsProps<Value extends string> = TabsBaseProps<Value>;

// `v-model:value`, written out rather than with defineModel: see useControllable.
const props = defineProps<TabsProps<Value>>();
const emit = defineEmits<{ "update:value": [value: Value] }>();
const { value, set } = useControllable(
  "value",
  () => props.value,
  // Without a default, the first tab: one tab is always selected.
  () => props.defaultValue ?? (props.items[0]?.value as Value),
  (next) => emit("update:value", next),
);

const focused = ref<string | null>(null);
const list = useTemplateRef<HTMLDivElement>("list");
const indicator = useTemplateRef<HTMLDivElement>("indicator");
let observer: TabIndicatorObserver | undefined;

onMounted(() => {
  if (!list.value || !indicator.value) return;
  observer = observeTabIndicator(list.value, indicator.value);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = undefined;
});

watch(
  [value, () => props.items, () => props.fullWidth],
  () => {
    observer?.sync(false);
  },
  { flush: "post" },
);

const onFocusOut = (event: FocusEvent) => {
  if (!list.value?.contains(event.relatedTarget as Node | null)) focused.value = null;
};

const onKeyDown = (event: KeyboardEvent) => {
  if (!(event.currentTarget instanceof HTMLElement)) return;
  const target = moveRovingFocus(list.value, TAB_SELECTOR, event.currentTarget, event, {
    orientation: "horizontal",
    loop: true,
  });
  if (!target) return;
  event.preventDefault();
  const next = target.dataset.value as Value | undefined;
  if (next !== undefined) set(next);
};
</script>

<template>
  <div :class="tabsClass(fullWidth ?? false)">
    <div
      ref="list"
      role="tablist"
      :aria-label="label"
      aria-orientation="horizontal"
      class="acme-tabs__list"
      @focusout="onFocusOut"
    >
      <button
        v-for="item in items"
        :key="item.value"
        type="button"
        role="tab"
        :aria-selected="item.value === value"
        :data-value="item.value"
        :tabindex="tabStopIndex(focused, item.value, item.value === value ? 0 : -1)"
        class="acme-tabs__tab"
        @focus="focused = item.value"
        @click="set(item.value)"
        @keydown="onKeyDown"
      >
        <Icon v-if="item.icon" :icon="item.icon" size="sm" />{{ item.label }}
      </button>
      <div ref="indicator" hidden aria-hidden="true" class="acme-tabs__indicator" />
    </div>
  </div>
</template>
