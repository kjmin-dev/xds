<script setup lang="ts">
import type { KbdBaseProps } from "@acme/ui-core";
export type KbdProps = KbdBaseProps;
const { label } = defineProps<KbdProps>();
</script>

<template><kbd class="acme-kbd">{{ label }}</kbd></template>
