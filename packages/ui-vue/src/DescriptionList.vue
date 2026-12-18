<script setup lang="ts">
import {
  DESCRIPTION_LIST_PARTS,
  type DescriptionListBaseProps,
  descriptionListClass,
  rootPart,
} from "@acme/ui-core";

export type { DescriptionItem, DescriptionListLayout } from "@acme/ui-core";

export type DescriptionListProps = DescriptionListBaseProps;

withDefaults(defineProps<DescriptionListProps>(), {
  layout: "stacked",
});
</script>

<template>
  <dl :class="[rootPart('DescriptionList'), descriptionListClass({ layout, columns })]">
    <div
      v-for="(item, index) in items"
      :key="item.id ?? `${item.term}-${index}`"
      :class="DESCRIPTION_LIST_PARTS.item"
    >
      <dt :class="DESCRIPTION_LIST_PARTS.term">{{ item.term }}</dt>
      <dd :class="DESCRIPTION_LIST_PARTS.description">{{ item.description }}</dd>
    </div>
  </dl>
</template>
