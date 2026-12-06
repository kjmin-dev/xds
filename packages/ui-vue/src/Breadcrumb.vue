<script setup lang="ts">
// Where the current view sits in the app: the places above it, each a link, then the view
// itself. A navigation landmark; the current place is marked as the page.
import {
  BREADCRUMB_PARTS,
  BREADCRUMB_SEPARATOR,
  type BreadcrumbBaseProps,
  rootPart,
} from "@acme/ui-core";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import Link from "./Link.vue";

export type { BreadcrumbItem } from "@acme/ui-core";
export type BreadcrumbProps = BreadcrumbBaseProps;

const { items, label } = defineProps<BreadcrumbProps>();
const labels = useLabels();
</script>

<template>
  <nav :class="rootPart('Breadcrumb')" :aria-label="label ?? labels.breadcrumb">
    <ol :class="BREADCRUMB_PARTS.list">
      <!-- Two places of a trail can share a label, so a place is known by where it is. -->
      <li v-for="(item, index) in items" :key="index" :class="BREADCRUMB_PARTS.item">
        <span
          v-if="index === items.length - 1"
          aria-current="page"
          :class="BREADCRUMB_PARTS.current"
          >{{ item.label }}</span
        >
        <template v-else>
          <Link :href="item.href" @press="item.onPress?.()">{{ item.label }}</Link>
          <Icon
            :icon="BREADCRUMB_SEPARATOR.icon"
            :size="BREADCRUMB_SEPARATOR.size"
            :class="BREADCRUMB_PARTS.separator"
          />
        </template>
      </li>
    </ol>
  </nav>
</template>
