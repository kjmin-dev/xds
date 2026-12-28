<script setup lang="ts">
// Draws the overlays of the components inside it (menus, dialogs, tooltips, the lists of fields)
// in `container` in place of the page's body. An app needs it where the browser shows one element
// over everything else: one in fullscreen, or a native dialog opened with `showModal()`. It draws
// nothing of its own.
import type { OverlayContainerTarget } from "@acme/ui-core";
import { provideOverlayContainer } from "./overlay-container.ts";

export type OverlayContainerProps = {
  /**
   * The element the overlays are drawn at the end of, or a function that gives it as one opens.
   * While it is `null`, as a template ref is before its element is drawn, they go where they would
   * without this.
   */
  container: OverlayContainerTarget;
};

const { container } = defineProps<OverlayContainerProps>();
defineSlots<{ default(): unknown }>();

provideOverlayContainer(() => container);
</script>

<template>
  <slot />
</template>
