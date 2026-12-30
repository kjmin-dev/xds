<script setup lang="ts">
// An item of a Menu. A component, so that a step of the highlight, which gives the items it does
// not reach the same props (`createItemPropsCache`), draws only the two it moves between: a
// `v-memo` on one branch of the list's `v-for` is shared by all of its items, and never holds.
// Only for Menu: the index does not export it.
import { check, chevronRight } from "@acme/tokens/icons";
import { type MenuItem, menuItemClass } from "@acme/ui-core";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";

defineProps<{ item: Exclude<MenuItem, "separator">; row: object }>();

const labels = useLabels();
</script>

<template>
  <div v-bind="row" :class="menuItemClass(item.danger)">
    <Icon v-if="item.icon" :icon="item.icon" size="sm" class="acme-menu__item-icon" />
    <span class="flex-1">{{ item.label }}</span>
    <kbd v-if="item.shortcut" class="acme-menu__shortcut">{{ item.shortcut }}</kbd>
    <!-- Named, so a screen reader hears the state that the check shows. -->
    <Icon v-if="item.selected" :icon="check" size="sm" :label="labels.stateSelected" />
    <Icon
      v-if="item.items"
      :icon="chevronRight"
      size="sm"
      class="acme-menu__item-icon acme-menu__chevron"
    />
  </div>
</template>
