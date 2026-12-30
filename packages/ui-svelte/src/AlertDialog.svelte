<!--
  @component
  Modal confirmation dialog for important or destructive actions. Blocks accidental scrim dismissal
  and moves initial focus to the safe cancel button. The focus stays inside, and returns to where it
  was when it closes.
-->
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
  import {
    ALERT_DIALOG_PARTS,
    alertDialogOptions,
    buttonClass,
    captureFocusOrigin,
    classes,
    dialogMachine,
    focusOnClose,
    rootAttributes,
    rootPart,
    trackPointerFocus,
  } from "@acme/ui-core";
  import * as dialog from "@zag-js/dialog";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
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
    returnFocus,
    onConfirm,
    onCancel,
    onOpenChange,
    class: className,
    style,
    ...rest
  }: AlertDialogProps = $props();

  const defaults = useDefaults("AlertDialog");
  const labels = useLabels();
  const id = $props.id();
  let surface = $state<HTMLDivElement>();
  let cancelButton = $state<HTMLButtonElement>();
  let opener: HTMLElement | null = null;
  let wasOpen = false;

  const effectiveTone = $derived(tone ?? defaults().tone ?? "default");
  const effectiveConfirm = $derived(confirmLabel ?? labels().confirm);
  const effectiveCancel = $derived(cancelLabel ?? labels().cancel);

  $effect.pre(() => {
    trackPointerFocus();
    if (open && !wasOpen) opener = untrack(() => captureFocusOrigin(surface));
    wasOpen = open;
  });
  const service = useMachine(dialogMachine, () => ({
    id,
    ...alertDialogOptions({ open, loading, cancel: handleCancel }),
    initialFocusEl: () => cancelButton ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => focusOnClose(opener, returnFocus),
  }));
  const api = $derived(dialog.connect(service, normalizeProps));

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

{#if api.open}
  <Portal>
    <div {...rootAttributes(rest)} class={classes(rootPart("AlertDialog"), className)} {style}>
      <!-- A press on the scrim keeps the focus in the dialog, which it leaves open.
         `data-inert-ignore` keeps the scrim from turning inert with the page, which a press goes
         through. -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        {...api.getBackdropProps()}
        data-inert-ignore=""
        onmousedown={(event) => event.preventDefault()}
        class={ALERT_DIALOG_PARTS.backdrop}
      ></div>
      <div {...api.getPositionerProps()} class={ALERT_DIALOG_PARTS.positioner}>
        <div {...api.getContentProps()} bind:this={surface} class={ALERT_DIALOG_PARTS.surface}>
          <div class={ALERT_DIALOG_PARTS.header}>
            <h2 {...api.getTitleProps()} class={ALERT_DIALOG_PARTS.title}>{title}</h2>
            {#if description}
              <p {...api.getDescriptionProps()} class={ALERT_DIALOG_PARTS.description}>
                {description}
              </p>
            {/if}
          </div>
          <div class={ALERT_DIALOG_PARTS.actions}>
            <!-- While it loads the buttons only say that they are disabled: the native attribute,
                 which is all a Button has, would drop the focus of the person who has just pressed
                 one. -->
            <button
              bind:this={cancelButton}
              type="button"
              class={buttonClass({ variant: "secondary", size: "md" })}
              aria-disabled={loading || undefined}
              onclick={handleCancel}
            >
              {effectiveCancel}
            </button>
            <button
              type="button"
              class={buttonClass({
                variant: effectiveTone === "danger" ? "danger" : "primary",
                size: "md",
              })}
              aria-disabled={loading || undefined}
              onclick={handleConfirm}
            >
              {effectiveConfirm}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Portal>
{/if}
