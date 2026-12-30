<script setup lang="ts">
// The rows of a Menu, or of a submenu, whose machine is `service`. Only for Menu: the index does
// not export it.
import {
  CLOSED_SUBMENU,
  createItemPropsCache,
  type MenuItem,
  menuItemValue,
  submenuId,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { normalizeProps } from "@zag-js/vue";
import { computed } from "vue";
import MenuRow from "./MenuRow.vue";
import MenuSubmenu from "./MenuSubmenu.vue";

const { id, items, service } = defineProps<{
  /** The id of the menu they are in. */
  id: string;
  items: readonly MenuItem[];
  service: menu.Service;
}>();

const api = computed(() => menu.connect(service, normalizeProps));
const keep = createItemPropsCache();
const rowProps = (item: Exclude<MenuItem, "separator">, index: number) => {
  const { disabled } = item;
  const row = api.value.getItemProps({ value: menuItemValue(id, items, index), disabled });
  return keep(`item:${index}`, item.items && disabled ? { ...row, ...CLOSED_SUBMENU } : row);
};
</script>

<template>
  <template v-for="(item, index) in items" :key="index">
    <div
      v-if="item === 'separator'"
      v-bind="api.getSeparatorProps()"
      class="acme-menu__separator"
    />
    <MenuSubmenu
      v-else-if="item.items && !item.disabled"
      :id="submenuId(id, index)"
      :item="item"
      :row="rowProps(item, index)"
      :parent="service"
    />
    <MenuRow v-else :item="item" :row="rowProps(item, index)" />
  </template>
</template>
