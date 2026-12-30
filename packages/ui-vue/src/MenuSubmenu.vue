<script setup lang="ts">
// The row of a Menu's item that has `items`, and the menu it opens beside itself: when the pointer
// rests on the row, at a press, and with the arrow key that points there, Enter or Space. Only for
// Menu: the index does not export it.
import { chooseMenuItem, clickSubmenuRow, keepListKeys, type MenuItem } from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { mergeProps, normalizeProps } from "@zag-js/vue";
import { computed, useTemplateRef } from "vue";
import MenuRow from "./MenuRow.vue";
import MenuRows from "./MenuRows.vue";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { useSubmenu } from "./submenu.ts";
import type { TriggerProps } from "./trigger.ts";

const { id, item, row, parent } = defineProps<{
  id: string;
  item: Extract<MenuItem, { items: readonly MenuItem[] }>;
  /** What the menu it is in gives the row. */
  row: object;
  parent: menu.Service;
}>();

const service = useSubmenu(() => ({
  id,
  label: item.label,
  parent,
  onSelect: ({ value }) => chooseMenuItem(item.items, value),
}));
const api = computed(() => menu.connect(service, normalizeProps));
const surface = useTemplateRef<HTMLDivElement>("surface");
const list = useTemplateRef<HTMLDivElement>("list");
const present = usePresence(
  () => api.value.open,
  () => [surface.value],
);
const rowProps = computed(() =>
  mergeProps(row as TriggerProps, api.value.getTriggerProps() as TriggerProps, {
    onClick: (event: MouseEvent) => clickSubmenuRow(event, service),
  }),
);
const content = computed(() =>
  mergeProps(api.value.getContentProps(), {
    // This handler runs before Zag's.
    onKeydown: (event: KeyboardEvent) =>
      keepListKeys(event, list.value, ".acme-menu__item:not([data-disabled])", (value) =>
        api.value.setHighlightedValue(value),
      ),
  }),
);
</script>

<template>
  <MenuRow :item="item" :row="rowProps" />
  <Portal v-if="present">
    <div v-bind="api.getPositionerProps()" class="acme-menu__positioner">
      <!-- Shown until its exit animation ends, as the menu itself is. -->
      <div v-bind="content" ref="surface" :hidden="false" class="acme-menu">
        <div v-bind="api.getListProps()" ref="list" class="acme-menu__list">
          <MenuRows :id="id" :items="item.items" :service="service" />
        </div>
      </div>
    </div>
  </Portal>
</template>
