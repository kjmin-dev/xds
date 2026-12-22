<script setup lang="ts">
// The frame of an app: a bar over its content, and the navigation that suits the shell's own
// width, under the content of a narrow one and beside it in a wide one. The drawer is a modal
// Drawer from the start edge.
import {
  APP_SHELL_PARTS,
  type AppShellBaseProps,
  type AppShellSizeClass,
  type AppShellSlots,
  appShellDrawer,
  appShellNavigation,
  rootPart,
  watchAppShellSize,
} from "@acme/ui-core";
import { computed, ref, useTemplateRef, watch } from "vue";
import Drawer from "./Drawer.vue";
import { useLabels } from "./labels.ts";

export type { AppShellSizeClass } from "@acme/ui-core";
export type AppShellProps = AppShellBaseProps;

const { title, drawerOpen = false, sizeClass = "auto" } = defineProps<AppShellProps>();
const emit = defineEmits<{
  /** As the drawer is dismissed. Set `drawerOpen` in it. */
  drawerOpenChange: [open: boolean];
  /** With the size class the shell first has, and each it changes to. */
  sizeClassChange: [sizeClass: AppShellSizeClass];
}>();
const slots = defineSlots<{
  topBar?(): unknown;
  /** Beside the content of an expanded shell. */
  sidebar?(): unknown;
  /** Beside the content of a medium shell. */
  navigationRail?(): unknown;
  /** Under the content of a compact shell. */
  tabBar?(): unknown;
  /**
   * What the drawer over the shell holds. A compact shell without this and without a `tabBar` has
   * its `sidebar` there.
   */
  drawer?(): unknown;
  /** The content. It keeps its state as the shell changes its size class. */
  default(): unknown;
}>();

const labels = useLabels();
const root = useTemplateRef<HTMLDivElement>("root");
const measured = ref<AppShellSizeClass>();
watch(
  [root, () => sizeClass === "auto"],
  ([shell, auto], _, onCleanup) => {
    if (shell && auto) onCleanup(watchAppShellSize(shell, (next) => (measured.value = next)));
  },
  { flush: "post" },
);
const current = computed(() => (sizeClass === "auto" ? measured.value : sizeClass));
watch(
  current,
  (next) => {
    if (next) emit("sizeClassChange", next);
  },
  { immediate: true },
);

// Not computed: slots are no reactive state, and a draw that adds one draws this again.
const given = (): AppShellSlots => ({
  sidebar: slots.sidebar !== undefined,
  navigationRail: slots.navigationRail !== undefined,
  tabBar: slots.tabBar !== undefined,
  drawer: slots.drawer !== undefined,
});
const held = () => appShellDrawer(current.value, given());
</script>

<template>
  <div ref="root" :class="rootPart('AppShell')" :data-size-class="sizeClass">
    <header v-if="slots.topBar || title" :class="APP_SHELL_PARTS.header">
      <h1 v-if="title" :class="APP_SHELL_PARTS.title">{{ title }}</h1>
      <slot name="topBar" />
    </header>
    <div :class="APP_SHELL_PARTS.body">
      <nav
        v-if="slots.navigationRail"
        :aria-label="labels.navigation"
        :class="APP_SHELL_PARTS.rail"
        :data-shown="appShellNavigation(given()).navigationRail"
      >
        <slot name="navigationRail" />
      </nav>
      <nav
        v-if="slots.sidebar && held() !== 'sidebar'"
        :aria-label="labels.navigation"
        :class="APP_SHELL_PARTS.sidebar"
        :data-shown="appShellNavigation(given()).sidebar"
      >
        <slot name="sidebar" />
      </nav>
      <main :class="APP_SHELL_PARTS.main"><slot /></main>
    </div>
    <nav
      v-if="slots.tabBar"
      :aria-label="labels.navigation"
      :class="APP_SHELL_PARTS.tabBar"
      :data-shown="appShellNavigation(given()).tabBar"
    >
      <slot name="tabBar" />
    </nav>
    <Drawer
      :open="drawerOpen && held() !== undefined"
      side="start"
      :title="labels.navigation"
      @close="emit('drawerOpenChange', false)"
    >
      <template v-if="held() === 'sidebar'"><slot name="sidebar" /></template>
      <template v-else><slot name="drawer" /></template>
    </Drawer>
  </div>
</template>
