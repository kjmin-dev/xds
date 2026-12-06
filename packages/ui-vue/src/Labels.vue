<script setup lang="ts">
// The names the components inside give their own parts, in the app's language: a banner's
// dismiss control, a search field's clear control, a calendar's month buttons. It draws nothing
// of its own unless `applyDirection` is enabled with a `locale`. A label passed to a component
// wins, and a Labels inside another replaces only the labels it names:
// `<Labels locale="ko" :value="{ dismiss: '닫기' }">`.
import { type ComponentLabels, directionForLocale } from "@acme/ui-core";
import { computed } from "vue";
import { provideLabels } from "./labels.ts";

export type LabelsProps = {
  /** Optional BCP-47 locale tag (such as `"ko"`, `"ja"`, or `"ar"`) selecting a built-in label preset. */
  locale?: string;
  /** When true and `locale` is set, applies `dir="ltr" | "rtl"` for that locale to the subtree. */
  applyDirection?: boolean;
  /** The labels, by key: `{ dismiss: "닫기", clear: "지우기" }`. */
  value?: Partial<ComponentLabels>;
};

const props = defineProps<LabelsProps>();
defineSlots<{ default(): unknown }>();

provideLabels(
  () => props.value,
  () => props.locale,
);

const dir = computed(() =>
  props.applyDirection && props.locale !== undefined ? directionForLocale(props.locale) : undefined,
);
</script>

<template>
  <div v-if="dir" :dir="dir" style="display: contents">
    <slot />
  </div>
  <slot v-else />
</template>
