<script setup lang="ts">
// Text that takes the person somewhere, in the type of the text around it. It is underlined, so
// it does not depend on color. With `href` it is a native link; without one, a button that
// assistive technology hears as a link.
//
// It also opens a HoverCard or a Tooltip it is the trigger of: their props reach it through inject.
import { LINK_ICON, LINK_PARTS, type LinkBaseProps, linkElement, rootPart } from "@acme/ui-core";
import { computed, useTemplateRef } from "vue";
import { focusable } from "./controlled.ts";
import Icon from "./Icon.vue";
import { useTrigger, withAttributes } from "./trigger.ts";

export type LinkProps = LinkBaseProps;

// The app's attributes are bound with the trigger's: see withAttributes.
defineOptions({ inheritAttrs: false });
const { href, external = false, disabled = false } = defineProps<LinkProps>();
/** `press` comes before the browser follows `href`. A disabled link never sends it. */
const emit = defineEmits<{ press: []; focus: [event: FocusEvent]; blur: [event: FocusEvent] }>();
const root = useTemplateRef<HTMLElement>("root");
defineExpose(focusable(() => root.value));
defineSlots<{
  /** The text, which names the link. */
  default(): unknown;
}>();
const element = computed(() => linkElement({ href, external, disabled }));
const attributes = useTrigger(() => ({
  class: rootPart("Link"),
  onClick: () => {
    if (!disabled) emit("press");
  },
  onFocus: (event: FocusEvent) => emit("focus", event),
  onBlur: (event: FocusEvent) => emit("blur", event),
}));
</script>

<template>
  <component
    :is="element.tag"
    ref="root"
    v-bind="{ ...withAttributes(attributes, $attrs), ...element.attributes }"
    ><slot /><Icon
      v-if="external"
      :icon="LINK_ICON.icon"
      :size="LINK_ICON.size"
      :class="LINK_PARTS.icon"
  /></component>
</template>
