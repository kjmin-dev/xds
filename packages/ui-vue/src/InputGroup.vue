<script setup lang="ts">
import {
  INPUT_GROUP_PARTS,
  type InputGroupBaseProps,
  inputGroupClass,
  rootPart,
} from "@acme/ui-core";

export type InputGroupProps = InputGroupBaseProps;

withDefaults(defineProps<InputGroupProps>(), {
  disabled: false,
  invalid: false,
});
</script>

<template>
  <div
    :data-disabled="disabled ? '' : undefined"
    :data-invalid="invalid ? '' : undefined"
    :class="[rootPart('InputGroup'), inputGroupClass({ disabled, invalid })]"
  >
    <span v-if="startAddon" :class="INPUT_GROUP_PARTS.addonStart">{{ startAddon }}</span>
    <div :class="INPUT_GROUP_PARTS.control"><slot /></div>
    <span v-if="endAddon" :class="INPUT_GROUP_PARTS.addonEnd">{{ endAddon }}</span>
  </div>
</template>
