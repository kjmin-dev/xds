<script setup lang="ts">
import { type ButtonGroupBaseProps, buttonGroupClass, rootPart } from "@acme/ui-core";

export type { ButtonGroupOrientation } from "@acme/ui-core";

export type ButtonGroupProps = ButtonGroupBaseProps;

withDefaults(defineProps<ButtonGroupProps>(), {
  orientation: "horizontal",
  attached: false,
});
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    :class="[rootPart('ButtonGroup'), buttonGroupClass({ orientation, attached })]"
  >
    <slot />
  </div>
</template>
