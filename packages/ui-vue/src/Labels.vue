<script setup lang="ts">
// The names the components inside give their own parts, in the app's language: a banner's
// dismiss control, a search field's clear control, a calendar's month buttons. It draws nothing
// of its own. A label passed to a component wins, and a Labels inside another replaces only the
// labels it names: `<Labels :value="{ dismiss: '닫기' }">`.
import type { ComponentLabels } from "@acme/ui-core";
import { provideLabels } from "./labels.ts";

export type LabelsProps = {
  /** The labels, by key: `{ dismiss: "닫기", clear: "지우기" }`. */
  value: Partial<ComponentLabels>;
};

const { value } = defineProps<LabelsProps>();
defineSlots<{ default(): unknown }>();

provideLabels(() => value);
</script>

<template>
  <slot />
</template>
