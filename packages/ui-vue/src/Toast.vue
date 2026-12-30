<script setup lang="ts">
// A short message about what just happened, which leaves on its own. It sits at the bottom
// center of the window, above everything else, and is announced politely without taking
// focus. The time does not run while the pointer is over it or focus is inside it.
//
// Do not put the only way to do something in a toast: it is gone in a few seconds.
import { motion } from "@acme/tokens";
import { readCssMs, rootPart, TOAST_PARTS, type ToastBaseProps, toastMark } from "@acme/ui-core";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watchEffect } from "vue";
import { useDefaults } from "./defaults.ts";

export type { ToastTone } from "@acme/ui-core";
export type ToastProps = ToastBaseProps;

// What the app puts on the root (its class, style, id and `data-*` attributes) goes on the toast
// itself, not on the region across the bottom of the window that it rises in.
defineOptions({ inheritAttrs: false });
const { open, message, tone, action, duration } = defineProps<ToastProps>();
const emit = defineEmits<{
  /** When the time is up and after the action. Set `open` to false in it. */
  close: [];
}>();

const options = useDefaults("Toast", () => ({ tone }));
const mark = computed(() => toastMark(options.value.tone));
const region = useTemplateRef<HTMLDivElement>("region");
// Vue's types for the DOM do not list `popover` yet.
const popover: Record<string, string> = { popover: "manual" };
// The toast the pointer is over and the one focus is in. A toast that closed under the pointer
// gets no event to say that the pointer left, so only one still in the page counts.
const hovered = ref<Element>();
const focused = ref<Element>();
const inPage = (toast: Element | undefined) => toast?.isConnected === true;

// The region is in the top layer for as long as the component is mounted, empty or not: a
// screen reader only announces what is added to a region it already knows.
onMounted(() => region.value?.showPopover?.());
onBeforeUnmount(() => {
  const element = region.value;
  if (element?.isConnected && element.matches(":popover-open")) element.hidePopover();
});

watchEffect((onCleanup) => {
  // Touch `message` so a replacement toast restarts the timer.
  void message;
  const ms =
    duration ?? readCssMs(region.value, "--acme-motion-duration-toast", motion.duration.toast);
  if (!open || inPage(hovered.value) || inPage(focused.value) || ms <= 0) return;
  const timer = setTimeout(() => emit("close"), ms);
  onCleanup(() => clearTimeout(timer));
});

function press(run: () => void) {
  run();
  emit("close");
}
</script>

<template>
  <div
    ref="region"
    v-bind="popover"
    role="status"
    aria-live="polite"
    aria-atomic="true"
    :class="TOAST_PARTS.region"
  >
    <!-- Hover and focus only pause the timer; the action inside is a real button. -->
    <div
      v-if="open"
      v-bind="$attrs"
      :class="[rootPart('Toast'), TOAST_PARTS.toast]"
      @pointerenter="hovered = $event.currentTarget as Element"
      @pointerleave="hovered = undefined"
      @focusin="focused = $event.currentTarget as Element"
      @focusout="focused = undefined"
    >
      <svg v-if="mark" viewBox="0 0 24 24" aria-hidden="true" :class="mark.class">
        <path fill="currentColor" :d="mark.d" />
      </svg>
      <span :class="TOAST_PARTS.message">{{ message }}</span>
      <button
        v-if="action"
        type="button"
        :class="TOAST_PARTS.action"
        @click="press(action.onPress)"
      >
        {{ action.label }}
      </button>
    </div>
  </div>
</template>
