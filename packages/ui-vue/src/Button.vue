<script setup lang="ts">
// A native button. It also opens a Menu or a Tooltip it is the trigger of: their props reach
// it through provide and inject.
import {
  BUTTON_ICON,
  type ButtonBaseProps,
  type ButtonVariantAttributes,
  buttonClass,
  buttonStyle,
  buttonVariantAttributes,
  isHeld,
} from "@acme/ui-core";
import { type ButtonHTMLAttributes, computed, useTemplateRef } from "vue";
import { focusable } from "./controlled.ts";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";
import Spinner from "./Spinner.vue";
import { useTrigger, withAttributes } from "./trigger.ts";

// `aria-label` is declared as `ariaLabel`: Vue keeps a prop under its camelized name, and a
// template still writes `aria-label`.

// The app's attributes are bound with the trigger's: see withAttributes.
defineOptions({ inheritAttrs: false });
export type ButtonProps = Omit<ButtonBaseProps, "aria-label"> & { ariaLabel?: string };

const {
  variant,
  size,
  iconStart,
  iconEnd,
  // Undefined unless given, so that only a toggle says whether it is pressed.
  selected = undefined,
  disabled = false,
  loading = false,
  fullWidth = false,
  type = "button",
  ariaLabel,
} = defineProps<ButtonProps>();
const emit = defineEmits<{
  press: [];
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
}>();
const button = useTemplateRef<HTMLButtonElement>("button");
defineExpose(focusable(() => button.value));
const slots = defineSlots<{
  /** Leave it out for a button that holds only an icon, and name that one with `aria-label`. */
  default?(): unknown;
}>();

const options = useDefaults("Button", () => ({ variant, size }), {
  variant: "secondary",
  size: "md",
});
const icon = computed(() => BUTTON_ICON[options.value.size]);
const held = computed(() => isHeld({ variant: options.value.variant, selected, disabled }));
const attributes = useTrigger(
  (): ButtonHTMLAttributes & ButtonVariantAttributes & { "data-pending"?: "" } => ({
    ...buttonVariantAttributes(options.value.variant),
    type,
    class: buttonClass({
      variant: options.value.variant,
      size: options.value.size,
      iconOnly: !slots.default && (iconStart !== undefined || iconEnd !== undefined),
      fullWidth,
    }),
    style: buttonStyle(options.value.variant),
    disabled,
    // Loading keeps the button focusable, so focus is not lost while it waits.
    "aria-disabled": loading ? "true" : undefined,
    "aria-busy": loading ? "true" : undefined,
    "data-pending": loading ? "" : undefined,
    "aria-pressed": selected === undefined ? undefined : selected ? "true" : "false",
    "aria-label": ariaLabel,
    onFocus: (event: FocusEvent) => emit("focus", event),
    onBlur: (event: FocusEvent) => emit("blur", event),
    onClick: (event: MouseEvent) => {
      // The press was taken already: block keyboard Enter/Space form submit or reset too.
      if (loading) {
        event.preventDefault();
        return;
      }
      emit("press");
    },
  }),
  () => loading,
);
</script>

<template>
  <button ref="button" v-bind="withAttributes(attributes, $attrs)">
    <template v-if="loading">
      <!-- Where the icon was, so the button keeps its width. -->
      <span v-if="iconStart" :class="icon.box"><Spinner size="sm" /></span>
      <Spinner v-else size="sm" />
    </template>
    <Icon v-else-if="iconStart" :icon="iconStart" :size="icon.size" :filled="held" />
    <slot />
    <Icon v-if="iconEnd" :icon="iconEnd" :size="icon.size" />
  </button>
</template>
