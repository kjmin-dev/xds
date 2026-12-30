<!--
  @component
  Shows the app's toasts one at a time, in their order: the first of `toasts`, which stays for its
  own `duration` or until its action is taken, and then the next, `motion.duration.normal` after the
  one before has gone, so that each is read and announced as a message of its own. Add a toast
  with `queueToast`, which keeps at most three waiting, and take one out in `onClose`. Put one
  where a single Toast would go.
-->
<script module lang="ts">
  import type { QueuedToast, ToastQueueBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  /** `class`, `style`, `id` and `data-*` go on the toast shown, as Toast takes them. */
  export type ToastQueueProps = ToastQueueBaseProps &
    RootProps & {
      /**
       * Called with a toast's id when its time is up or its action was taken. Take it out of
       * `toasts` in it.
       */
      onClose: (id: QueuedToast["id"]) => void;
    };
</script>

<script lang="ts">
  import { motion } from "@acme/tokens";
  import { readCssMs, toastQueueStep } from "@acme/ui-core";
  import Toast from "./Toast.svelte";

  let { toasts, onClose, ...root }: ToastQueueProps = $props();

  let visible = $state<QueuedToast["id"]>();
  const step = $derived(toastQueueStep(toasts, visible));
  const shown = $derived(step === "keep" ? toasts[0] : undefined);

  $effect(() => {
    const first = toasts[0];
    if (step === "close") {
      visible = undefined;
      return;
    }
    if (step !== "wait" || first === undefined) return;
    const gap = readCssMs(null, "--acme-motion-duration-normal", motion.duration.normal);
    const timer = setTimeout(() => (visible = first.id), gap);
    return () => clearTimeout(timer);
  });
</script>

<Toast
  {...root}
  open={shown !== undefined}
  message={shown?.message ?? ""}
  tone={shown?.tone ?? "neutral"}
  action={shown?.action}
  duration={shown?.duration}
  onClose={() => {
    if (shown !== undefined) onClose(shown.id);
  }}
/>
