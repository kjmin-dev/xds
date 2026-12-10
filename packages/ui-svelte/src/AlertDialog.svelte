<script module lang="ts">
  import type { AlertDialogBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { AlertDialogTone } from "@acme/ui-core";

  export type AlertDialogProps = AlertDialogBaseProps &
    RootProps & {
      onConfirm?: () => void;
      onCancel?: () => void;
      onOpenChange?: (open: boolean) => void;
    };
</script>

<script lang="ts">
  import { ALERT_DIALOG_PARTS, classes, rootAttributes, rootPart } from "@acme/ui-core";
  import { tick } from "svelte";
  import Button from "./Button.svelte";
  import { useDefaults } from "./defaults.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";

  let {
    open,
    title,
    description,
    tone,
    confirmLabel,
    cancelLabel,
    loading = false,
    onConfirm,
    onCancel,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: AlertDialogProps = $props();

  const defaults = useDefaults("AlertDialog");
  const labels = useLabels();
  const baseId = $props.id();
  const titleId = `${baseId}-title`;
  const descriptionId = `${baseId}-desc`;
  let cancelWrap = $state<HTMLDivElement | null>(null);

  const effectiveTone = $derived(tone ?? defaults().tone ?? "default");
  const effectiveConfirm = $derived(confirmLabel ?? labels().confirm);
  const effectiveCancel = $derived(cancelLabel ?? labels().cancel);

  $effect(() => {
    if (!open) return;
    void tick().then(() => cancelWrap?.querySelector("button")?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        event.preventDefault();
        onCancel?.();
        onOpenChange?.(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  function handleCancel() {
    if (loading) return;
    onCancel?.();
    onOpenChange?.(false);
  }

  function handleConfirm() {
    if (loading) return;
    onConfirm?.();
  }
</script>

{#if open}
  <Portal>
    <div {...rootAttributes(rest)} class={classes(rootPart("AlertDialog"), className)} {style}>
      <div class={ALERT_DIALOG_PARTS.backdrop} aria-hidden="true"></div>
      <div class={ALERT_DIALOG_PARTS.positioner}>
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          class={ALERT_DIALOG_PARTS.surface}
        >
          <div class={ALERT_DIALOG_PARTS.header}>
            <h2 id={titleId} class={ALERT_DIALOG_PARTS.title}>{title}</h2>
            {#if description}
              <p id={descriptionId} class={ALERT_DIALOG_PARTS.description}>{description}</p>
            {/if}
          </div>
          <div class={ALERT_DIALOG_PARTS.actions}>
            <div bind:this={cancelWrap}>
              <Button variant="secondary" size="md" disabled={loading} onPress={handleCancel}>
                {effectiveCancel}
              </Button>
            </div>
            <Button
              variant={effectiveTone === "danger" ? "danger" : "primary"}
              size="md"
              disabled={loading}
              onPress={handleConfirm}
            >
              {effectiveConfirm}
            </Button>
          </div>
        </div>
      </div>
    </div>
  </Portal>
{/if}
