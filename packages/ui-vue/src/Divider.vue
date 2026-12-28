<script setup lang="ts">
// A line between groups of content. Decorative lines use the low-contrast border color.
import { classes, dividerClass, rootPart } from "@acme/ui-core";

export type DividerProps = Record<string, never>;
</script>

<template>
  <hr role="presentation" :class="classes(rootPart('Divider'), dividerClass)" />
</template>
