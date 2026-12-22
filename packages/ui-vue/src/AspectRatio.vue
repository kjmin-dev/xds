<script setup lang="ts">
import { ASPECT_RATIO_PARTS, type AspectRatioBaseProps, rootPart } from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";

export type { AspectRatioValue } from "@acme/ui-core";
export type AspectRatioProps = AspectRatioBaseProps;

const props = withDefaults(defineProps<AspectRatioProps>(), {
  ratio: undefined,
});

const defaults = useDefaults("AspectRatio", () => ({ ratio: props.ratio }));
const resolvedRatio = computed(() => defaults.value.ratio ?? "16:9");
</script>

<template>
  <div :class="rootPart('AspectRatio')" :data-ratio="resolvedRatio">
    <div :class="ASPECT_RATIO_PARTS.content">
      <slot />
    </div>
  </div>
</template>
