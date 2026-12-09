<script setup lang="ts">
// A choice that filters what is shown. Unlike a Badge it is pressed. A selected chip is tinted,
// outlined and marked with a check, so the state does not depend on color.
//
// It is a toggle button: assistive technology hears whether it is pressed.
import {
  type ChipBaseProps,
  chipClass,
  chipIcon,
  chipStyle,
  chipVariantAttributes,
  classes,
  rootPart,
} from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";

export type ChipProps = ChipBaseProps;

const { variant, label, selected = false, disabled = false, iconStart } = defineProps<ChipProps>();
const options = useDefaults("Chip", () => ({ variant }));
const emit = defineEmits<{ press: [] }>();
const icon = computed(() => chipIcon({ selected, iconStart }));
</script>

<template>
  <button
    v-bind="chipVariantAttributes(options.variant)"
    type="button"
    :aria-pressed="selected ? 'true' : 'false'"
    :disabled="disabled"
    :class="classes(rootPart('Chip'), chipClass(selected, options.variant))"
    :style="chipStyle(options.variant)"
    @click="emit('press')"
  >
    <Icon v-if="icon" :icon="icon" size="sm" />{{ label }}
  </button>
</template>
