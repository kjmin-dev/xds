<!--
  @component
  A window that interrupts the screen for a confirmation or a short task. Everything behind it is
  dimmed and cannot be reached until it closes.

  It is a modal dialog named by its title and described by its description. Focus moves into it,
  stays inside it, and returns to where it was when it closes.
-->
<script module lang="ts">
  import type { DrawerBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  /** Its root is the dialog itself, while it is open, not the scrim around it. */
  export type DrawerProps = DrawerBaseProps &
    RootProps & {
      /** Called on Escape and on a press outside the dialog. Set `open` to false in it. */
      onClose: () => void;
      /** The body, between the description and the actions. It scrolls when it is too tall. */
      children?: Snippet;
      /** Buttons, in a row at the end edge. Put the main action last. */
      actions?: Snippet;
    };
</script>

<script lang="ts">
  import {
    captureFocusOrigin,
    classes,
    dialogMachine,
    focusOnClose,
    focusOnOpen,
    overlayDismissable,
    rootAttributes,
    trackPointerFocus,
  } from "@acme/ui-core";
  import * as dialog from "@zag-js/dialog";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { resetTrigger } from "./trigger.svelte.ts";

  let {
    open,
    title,
    description,
    dismissible,
    dismissOnPressOutside = true,
    returnFocus,
    side = "end",
    closeLabel,
    onClose,
    class: className,
    style,
    children,
    actions,
    ...rest
  }: DrawerProps = $props();

  const id = $props.id();
  const labels = useLabels();
  let backdrop = $state<HTMLDivElement>();
  let positioner = $state<HTMLDivElement>();
  let content = $state<HTMLElement>();
  let opener: HTMLElement | null = null;
  let wasOpen = false;
  $effect.pre(() => {
    trackPointerFocus();
    if (open && !wasOpen) opener = untrack(() => captureFocusOrigin(content));
    wasOpen = open;
  });
  const service = useMachine(dialogMachine, () => ({
    id,
    // The app's id names the dialog, and what Zag points at it points there.
    ids: rest.id === undefined ? undefined : { content: rest.id },
    open,
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) onClose();
    },
    dismissable: overlayDismissable({ dismissible, dismissOnPressOutside }),
    // The dialog itself rather than its first field or button: a screen reader then reads the
    // title and the description first. A field that takes the focus as it is drawn keeps it.
    initialFocusEl: () => focusOnOpen(content),
    // In WebKit a pointer click on a button leaves focus on document.body, so Zag would have
    // nothing to return to on close unless we supply the control that opened the dialog.
    finalFocusEl: () => focusOnClose(opener, returnFocus),
  }));
  const api = $derived(dialog.connect(service, normalizeProps));
  const present = createPresence(
    () => api.open,
    () => [backdrop, positioner],
  );
  // Nothing inside opens an overlay from a control outside it.
  resetTrigger();
</script>

{#if present()}
  <Portal>
    <!-- A press on the scrim keeps the focus in the dialog: a dialog that cannot be dismissed stays
       open, and the focus would go to the page. `data-inert-ignore` keeps the scrim from turning
       inert with the page, which a press goes through. The backdrop and the dialog stay shown
       until their exit animation ends; Zag would hide them as the dialog closes. -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      {...api.getBackdropProps()}
      data-inert-ignore=""
      bind:this={backdrop}
      hidden={false}
      onmousedown={(event) => event.preventDefault()}
      class="acme-drawer__backdrop"
    ></div>
    <div {...api.getPositionerProps()} bind:this={positioner} class="acme-drawer__positioner">
      <section
        {...mergeProps(api.getContentProps(), {
          ...rootAttributes(rest),
          class: classes("acme-drawer", className),
          style,
        })}
        bind:this={content}
        data-side={side}
        hidden={false}
      >
        {#if dismissible ?? true}<button
            type="button"
            {...api.getCloseTriggerProps()}
            aria-label={closeLabel ?? labels().close}
            class="acme-drawer__close"><span aria-hidden="true">×</span></button
          >{/if}
        <h2 {...api.getTitleProps()} class="acme-drawer__title">{title}</h2>
        {#if description}
          <p {...api.getDescriptionProps()} class="acme-drawer__description">{description}</p>
        {/if}
        {#if children}
          <div class="acme-drawer__body">{@render children()}</div>
        {/if}
        {#if actions}
          <div class="acme-drawer__actions">{@render actions()}</div>
        {/if}
      </section>
    </div>
  </Portal>
{/if}
