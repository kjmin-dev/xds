<script setup lang="ts">
import { rootPart, type StackBaseProps } from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";

export type { StackAlign, StackGap, StackJustify, StackLayout } from "@acme/ui-core";
export type StackProps = StackBaseProps;

const props = withDefaults(defineProps<StackProps>(), {
  layout: undefined,
  gap: "md",
  align: "stretch",
  justify: "start",
  wrap: false,
});

const defaults = useDefaults("Stack", () => ({ layout: props.layout }));
const resolvedLayout = computed(() => defaults.value.layout ?? "vertical");
</script>

<template>
  <div
    :class="rootPart('Stack')"
    :data-layout="resolvedLayout"
    :data-gap="gap"
    :data-align="align"
    :data-justify="justify"
    :data-wrap="wrap ? 'true' : undefined"
  >
    <slot />
  </div>
</template>
