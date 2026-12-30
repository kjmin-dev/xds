<script setup lang="ts">
// The rows of a Menubar's open menu, or of a submenu in it, whose machine is `service`. Only for
// Menubar: the index does not export it.
import {
  CLOSED_SUBMENU,
  createItemPropsCache,
  MENUBAR_PARTS,
  type MenubarItem,
  menubarItemValue,
  submenuId,
} from "@acme/ui-core";
import * as menu from "@zag-js/menu";
import { normalizeProps } from "@zag-js/vue";
import { computed } from "vue";
import MenubarRow from "./MenubarRow.vue";
import MenubarSubmenu, { type Bar } from "./MenubarSubmenu.vue";

const { id, items, service, bar } = defineProps<{
  /** The id of the menu they are in. */
  id: string;
  items: readonly MenubarItem[];
  service: menu.Service;
  bar: Bar;
}>();

const api = computed(() => menu.connect(service, normalizeProps));
const keep = createItemPropsCache();
const rowProps = (item: MenubarItem) => {
  const { disabled } = item;
  const row = api.value.getItemProps({ value: menubarItemValue(id, item), disabled });
  return keep(item.id, item.items && disabled ? { ...row, ...CLOSED_SUBMENU } : row);
};
</script>

<template>
  <template v-for="item in items" :key="item.id">
    <div v-if="item.separator" v-bind="api.getSeparatorProps()" :class="MENUBAR_PARTS.separator" />
    <MenubarSubmenu
      v-else-if="item.items && !item.disabled"
      :id="submenuId(id, item.id)"
      :item="item"
      :row="rowProps(item)"
      :parent="service"
      :bar="bar"
    />
    <MenubarRow v-else :item="item" :row="rowProps(item)" />
  </template>
</template>
