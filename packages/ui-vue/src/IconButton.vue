<script setup lang="ts">
// A button that holds only an icon, in Button's variants, sizes and states. It is a square as
// tall as a Button of its size, and its pressable area is never smaller than the minimum
// target, even when the square is. Like Button, it opens a Menu or a Tooltip it is the trigger
// of.
import {
  type ButtonVariantAttributes,
  buttonClass,
  buttonStyle,
  buttonVariantAttributes,
  ICON_BUTTON_BOX,
  type IconButtonBaseProps,
  isHeld,
} from "@acme/ui-core";
import { type ButtonHTMLAttributes, useTemplateRef } from "vue";
import { focusable } from "./controlled.ts";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";
import Spinner from "./Spinner.vue";
import { useTrigger, withAttributes } from "./trigger.ts";

// The app's attributes are bound with the trigger's: see withAttributes.
defineOptions({ inheritAttrs: false });
export type IconButtonProps = IconButtonBaseProps;

const {
  icon,
  label,
  variant,
  size,
  // Undefined unless given, so that only a toggle says whether it is pressed.
  selected = undefined,
  disabled = false,
  loading = false,
} = defineProps<IconButtonProps>();
const emit = defineEmits<{
  press: [];
  focus: [event: FocusEvent];
  blur: [event: FocusEvent];
}>();
const button = useTemplateRef<HTMLButtonElement>("button");
defineExpose(focusable(() => button.value));
const options = useDefaults("IconButton", () => ({ variant, size }), {
  variant: "ghost",
  size: "md",
});

const attributes = useTrigger(
  (): ButtonHTMLAttributes & ButtonVariantAttributes & { "data-pending"?: "" } => ({
    ...buttonVariantAttributes(options.value.variant),
    type: "button",
    class: buttonClass({ ...options.value, iconButton: true }),
    style: buttonStyle(options.value.variant),
    disabled,
    "aria-disabled": loading ? "true" : undefined,
    "aria-busy": loading ? "true" : undefined,
    "data-pending": loading ? "" : undefined,
    "aria-pressed": selected === undefined ? undefined : selected ? "true" : "false",
    "aria-label": label,
    onFocus: (event: FocusEvent) => emit("focus", event),
    onBlur: (event: FocusEvent) => emit("blur", event),
    onClick: () => {
      if (!loading) emit("press");
    },
  }),
  () => loading,
);
</script>

<template>
  <button ref="button" v-bind="withAttributes(attributes, $attrs)">
    <span v-if="loading" :class="ICON_BUTTON_BOX[options.size]"><Spinner size="sm" /></span>
    <Icon
      v-else
      :name="icon"
      :size="options.size"
      :filled="isHeld({ variant: options.variant, selected, disabled })"
    />
  </button>
</template>
