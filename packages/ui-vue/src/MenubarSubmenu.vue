<script lang="ts">
import type { MenubarItem, MenubarMenu } from "@acme/ui-core";
import type * as menu from "@zag-js/menu";

/** The bar, for what is done with a choice in a submenu, and the keys that go on from it. */
export type Bar = { id: string; menus: readonly MenubarMenu[]; service: menu.Service };
</script>

<script setup lang="ts">
// The row of a Menubar's item that has `items`, and the menu it opens beside itself. Only for
// Menubar: the index does not export it.
import { clickSubmenuRow, MENUBAR_PARTS, moveMenubarMenu } from "@acme/ui-core";
import { connect } from "@zag-js/menu";
import { mergeProps, normalizeProps } from "@zag-js/vue";
import { computed, useTemplateRef } from "vue";
import MenubarRow from "./MenubarRow.vue";
import MenubarRows from "./MenubarRows.vue";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { useSubmenu } from "./submenu.ts";
import type { TriggerProps } from "./trigger.ts";

const { id, item, row, parent, bar } = defineProps<{
  id: string;
  item: MenubarItem;
  /** What the menu it is in gives the row. */
  row: object;
  parent: menu.Service;
  bar: Bar;
}>();

const service = useSubmenu(() => ({
  id,
  label: item.label,
  parent,
  onSelect: (details) => bar.service.prop("onSelect")?.(details),
}));
const api = computed(() => connect(service, normalizeProps));
const popup = useTemplateRef<HTMLDivElement>("popup");
const present = usePresence(
  () => api.value.open,
  () => [popup.value],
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
      moveMenubarMenu(event, connect(bar.service, normalizeProps), bar.menus, bar.id, true),
  }),
);
</script>

<template>
  <MenubarRow :item="item" :row="rowProps" />
  <Portal v-if="present">
    <div v-bind="api.getPositionerProps()" :class="MENUBAR_PARTS.positioner">
      <!-- Shown through its exit animation, as the menu itself is. -->
      <div v-bind="content" ref="popup" :hidden="false" :class="MENUBAR_PARTS.popup">
        <div v-bind="api.getListProps()" :class="MENUBAR_PARTS.list">
          <MenubarRows :id="id" :items="item.items ?? []" :service="service" :bar="bar" />
        </div>
      </div>
    </div>
  </Portal>
</template>
