<script setup lang="ts">
// An item of a Menubar's open menu, or of a submenu in it. Only for Menubar: the index does not
// export it.
import { chevronRight } from "@acme/tokens/icons";
import { MENUBAR_PARTS, type MenubarItem, menubarItemClass } from "@acme/ui-core";
import Icon from "./Icon.vue";

defineProps<{ item: MenubarItem; row: object }>();
</script>

<template>
  <div v-bind="row" :class="menubarItemClass(item.danger)">
    <span :class="MENUBAR_PARTS.itemLabel">{{ item.label }}</span>
    <kbd v-if="item.shortcut" :class="MENUBAR_PARTS.shortcut">{{ item.shortcut }}</kbd>
    <Icon v-if="item.items" :icon="chevronRight" size="sm" :class="MENUBAR_PARTS.chevron" />
  </div>
</template>
