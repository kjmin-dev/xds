<script setup lang="ts">
// Shows the app's toasts one at a time, in their order: the first of `toasts`, which stays for
// its own `duration` or until its action is taken, and then the next, `motion.duration.normal`
// after the one before has gone, so that each is read and announced as a message of its own.
// Add a toast with `queueToast`, which keeps at most three waiting, and take one out on
// `close`. Put one where a single Toast would go.
import { motion } from "@acme/tokens";
import {
  type QueuedToast,
  readCssMs,
  type ToastQueueBaseProps,
  toastQueueStep,
} from "@acme/ui-core";
import { computed, ref, watch } from "vue";
import Toast from "./Toast.vue";

export type ToastQueueProps = ToastQueueBaseProps;

const props = defineProps<ToastQueueProps>();
const emit = defineEmits<{
  /** With a toast's id, when its time is up or its action was taken. Take it out of `toasts`. */
  close: [id: QueuedToast["id"]];
}>();

const visible = ref<QueuedToast["id"]>();
const step = computed(() => toastQueueStep(props.toasts, visible.value));
const shown = computed(() => (step.value === "keep" ? props.toasts[0] : undefined));

// A watcher, not `watchEffect`: closing sets `visible`, which changes the step again, and only a
// watcher's callback runs again for a change it made itself.
watch(
  [step, () => props.toasts[0]],
  ([current, first], _, onCleanup) => {
    if (current === "close") {
      visible.value = undefined;
      return;
    }
    if (current !== "wait" || first === undefined) return;
    const gap = readCssMs(null, "--acme-motion-duration-normal", motion.duration.normal);
    const timer = setTimeout(() => (visible.value = first.id), gap);
    onCleanup(() => clearTimeout(timer));
  },
  { immediate: true },
);
</script>

<template>
  <Toast
    :open="shown !== undefined"
    :message="shown?.message ?? ''"
    :tone="shown?.tone ?? 'neutral'"
    :action="shown?.action"
    :duration="shown?.duration"
    @close="shown !== undefined && emit('close', shown.id)"
  />
</template>
