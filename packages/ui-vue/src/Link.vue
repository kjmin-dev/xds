<script setup lang="ts">
// Text that takes the person somewhere, in the type of the text around it. It is underlined, so
// it does not depend on color. With `href` it is a native link; without one, a button that
// assistive technology hears as a link.
import { LINK_ICON, LINK_PARTS, type LinkBaseProps, linkElement, rootPart } from "@acme/ui-core";
import { computed, useTemplateRef } from "vue";
import { focusable } from "./controlled.ts";
import Icon from "./Icon.vue";

export type LinkProps = LinkBaseProps;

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

function press() {
  if (!disabled) emit("press");
}
</script>

<template>
  <component
    :is="element.tag"
    ref="root"
    v-bind="element.attributes"
    :class="rootPart('Link')"
    @click="press"
    @focus="emit('focus', $event)"
    @blur="emit('blur', $event)"
    ><slot /><Icon
      v-if="external"
      :icon="LINK_ICON.icon"
      :size="LINK_ICON.size"
      :class="LINK_PARTS.icon"
  /></component>
</template>
