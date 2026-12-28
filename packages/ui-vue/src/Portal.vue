<script setup lang="ts">
// Renders its content at the end of the body, or of the closest OverlayContainer's element, on the
// client while mirroring any subtree `[data-theme]` and `[data-acme-theme]` attributes from where
// the portal sits so scoped themes reach portaled overlays, and stays out of SSR markup until
// mounted on the client.
import { syncThemeScope } from "@acme/ui-core";
import { onMounted, ref, useTemplateRef, watchEffect } from "vue";
import { useOverlayContainer } from "./overlay-container.ts";

defineSlots<{ default(): unknown }>();

const container = useOverlayContainer();
const mounted = ref(false);
const anchor = useTemplateRef<HTMLSpanElement>("anchor");
const host = useTemplateRef<HTMLDivElement>("host");

onMounted(() => {
  mounted.value = true;
});

watchEffect((onCleanup) => {
  if (!mounted.value || !anchor.value || !host.value) return;
  onCleanup(syncThemeScope(anchor.value, host.value));
});
</script>

<template>
  <span ref="anchor" hidden style="display: none" />
  <Teleport v-if="mounted" :to="container()">
    <div ref="host" style="display: contents"><slot /></div>
  </Teleport>
</template>
