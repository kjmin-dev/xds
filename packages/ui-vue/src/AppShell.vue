<script setup lang="ts">
import { APP_SHELL_PARTS, type AppShellBaseProps, rootPart } from "@acme/ui-core";
import { onBeforeUnmount, useSlots, watch } from "vue";

export type AppShellProps = AppShellBaseProps;

const props = withDefaults(defineProps<AppShellProps>(), {
  title: undefined,
  drawerOpen: false,
});
const emit = defineEmits<{
  drawerOpenChange: [open: boolean];
}>();
const slots = useSlots();

const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    event.preventDefault();
    emit("drawerOpenChange", false);
  }
};

watch(
  () => Boolean(props.drawerOpen && slots.drawer),
  (active) => {
    if (active) {
      window.addEventListener("keydown", onKeyDown);
    } else {
      window.removeEventListener("keydown", onKeyDown);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeyDown);
});
</script>

<template>
  <div :class="rootPart('AppShell')" :data-drawer-open="drawerOpen ? 'true' : 'false'">
    <header v-if="slots.topBar || title" :class="APP_SHELL_PARTS.header">
      <h1 v-if="title" :class="APP_SHELL_PARTS.title">{{ title }}</h1>
      <slot name="topBar" />
    </header>
    <div :class="APP_SHELL_PARTS.body">
      <nav v-if="slots.navigationRail" aria-label="Navigation rail" :class="APP_SHELL_PARTS.rail">
        <slot name="navigationRail" />
      </nav>
      <nav v-if="slots.sidebar" aria-label="Sidebar" :class="APP_SHELL_PARTS.sidebar">
        <slot name="sidebar" />
      </nav>
      <main :class="APP_SHELL_PARTS.main">
        <slot />
      </main>
    </div>
    <nav v-if="slots.tabBar" aria-label="Tab bar" :class="APP_SHELL_PARTS.tabBar">
      <slot name="tabBar" />
    </nav>
    <template v-if="slots.drawer && drawerOpen">
      <div
        :class="APP_SHELL_PARTS.drawerBackdrop"
        aria-hidden="true"
        @click="emit('drawerOpenChange', false)"
      />
      <aside aria-label="Drawer" :class="APP_SHELL_PARTS.drawer">
        <slot name="drawer" />
      </aside>
    </template>
  </div>
</template>
