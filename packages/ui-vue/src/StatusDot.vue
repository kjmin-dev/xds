<script setup lang="ts">
import { rootPart, STATUS_DOT_PARTS, type StatusDotBaseProps, statusDotClass } from "@acme/ui-core";

export type { StatusDotSize, StatusDotTone } from "@acme/ui-core";

export type StatusDotProps = StatusDotBaseProps;

withDefaults(defineProps<StatusDotProps>(), {
  tone: "neutral",
  size: "md",
  pulse: false,
});
</script>

<template>
  <span :class="[rootPart('StatusDot'), STATUS_DOT_PARTS.root]">
    <span :class="statusDotClass({ tone, size, pulse })" :aria-hidden="label ? true : undefined" />
    <span v-if="label" :class="STATUS_DOT_PARTS.label">{{ label }}</span>
  </span>
</template>
