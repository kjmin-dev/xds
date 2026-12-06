<script setup lang="ts">
import {
  classes,
  rootPart,
  type TextBaseProps,
  textClass,
  textStyle,
  textVariantAttributes,
} from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";

export type TextProps = TextBaseProps & {
  /** The element to render. Pick it for the document outline (`h1`, `h2`, `p`), not for looks. */
  as?: keyof HTMLElementTagNameMap;
};

const { variant, tone, as = "p" } = defineProps<TextProps>();
defineSlots<{ default(): unknown }>();
const options = useDefaults("Text", () => ({ variant, tone }));
const hasExplicitTone = computed(() => tone !== undefined);
const variantAttrs = computed(() => textVariantAttributes(options.value.variant));
const variantStyle = computed(() =>
  textStyle(options.value.variant, hasExplicitTone.value ? tone : undefined),
);
</script>

<template>
  <component
    :is="as"
    v-bind="variantAttrs"
    :class="classes(rootPart('Text'), textClass({ ...options, hasExplicitTone }))"
    :style="variantStyle"
    ><slot
  /></component>
</template>
