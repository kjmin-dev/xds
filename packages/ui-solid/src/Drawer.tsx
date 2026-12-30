import {
  captureFocusOrigin,
  classes,
  dialogMachine,
  focusOnClose,
  focusOnOpen,
  type DrawerBaseProps,
  overlayDismissable,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, type Element, onSettled, Show } from "solid-js";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { TriggerContext } from "./trigger.ts";
import { withStyle } from "./zag-style.ts";

export type DrawerProps = DrawerBaseProps &
  RootProps & {
    /** Called on Escape and on a press outside the dialog. Set `open` to false in it. */
    onClose: () => void;
    /** The body, between the description and the actions. It scrolls when it is too tall. */
    children?: Element;
    /** Buttons, in a row at the end edge. Put the main action last. */
    actions?: Element;
  };

/**
 * A window that interrupts the screen for a confirmation or a short task. Everything behind it
 * is dimmed and cannot be reached until it closes.
 *
 * It is a modal dialog named by its title and described by its description. Focus moves into
 * it, stays inside it, and returns to where it was when it closes.
 *
 * Its `class` and `style` are the dialog's surface's, not the backdrop's.
 */
export function Drawer(props: DrawerProps) {
  const id = createUniqueId();
  const labels = useLabels();
  let backdrop: HTMLDivElement | undefined;
  let positioner: HTMLDivElement | undefined;
  let content: HTMLElement | undefined;
  let opener: HTMLElement | null = null;
  let wasOpen = false;
  onSettled(() => {
    trackPointerFocus();
  });
  createEffect(
    () => props.open,
    (isOpen) => {
      if (isOpen && !wasOpen) opener = captureFocusOrigin(content);
      wasOpen = isOpen;
    },
  );
  const service = useMachine(dialogMachine, () => ({
    id,
    // The app's id goes on the surface, where Zag looks for it by this one.
    ids: { content: props.id },
    open: props.open,
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) props.onClose();
    },
    dismissable: overlayDismissable({
      dismissible: props.dismissible,
      dismissOnPressOutside: props.dismissOnPressOutside,
    }),
    // The dialog itself rather than its first field or button: a screen reader then reads the
    // title and the description first. A field that takes the focus as it is drawn keeps it.
    initialFocusEl: () => focusOnOpen(content),
    // In WebKit a pointer click on a button leaves focus on document.body, so Zag would have
    // nothing to return to on close unless we supply the control that opened the dialog.
    finalFocusEl: () => focusOnClose(opener, props.returnFocus),
  }));
  const api = createMemo(() => dialog.connect(service, normalizeProps));
  const contentProps = withStyle(
    () => api().getContentProps(),
    () => props.style,
    rootAttributes(props),
  );
  const present = createPresence(
    () => api().open,
    () => [backdrop, positioner],
  );
  return (
    <Show when={present()}>
      <Portal>
        {/* Nothing inside opens an overlay from a control outside it. */}
        <TriggerContext value={null}>
          {/* A press on the scrim keeps the focus in the dialog: a dialog that cannot be
              dismissed stays open, and the focus would go to the page. `data-inert-ignore`
              keeps the scrim from turning inert with the page, which a press goes through.
              The backdrop and the dialog stay shown until their exit animation ends; Zag
              would hide them as the dialog closes. */}
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
          <div
            {...api().getBackdropProps()}
            data-inert-ignore=""
            ref={(element) => (backdrop = element)}
            hidden={false}
            onMouseDown={(event) => event.preventDefault()}
            class="acme-drawer__backdrop"
          />
          <div
            {...api().getPositionerProps()}
            ref={(element) => (positioner = element)}
            class="acme-drawer__positioner"
          >
            <section
              {...contentProps}
              ref={(element) => (content = element)}
              hidden={false}
              data-side={props.side ?? "end"}
              class={classes("acme-drawer", props.class)}
            >
              <Show when={props.dismissible ?? true}>
                <button
                  type="button"
                  {...api().getCloseTriggerProps()}
                  aria-label={props.closeLabel ?? labels().close}
                  class="acme-drawer__close"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </Show>
              <h2 {...api().getTitleProps()} class="acme-drawer__title">
                {props.title}
              </h2>
              <Show when={props.description}>
                <p {...api().getDescriptionProps()} class="acme-drawer__description">
                  {props.description}
                </p>
              </Show>
              {/* `when` reads each slot once, and the accessor hands back those same nodes. */}
              <Show when={props.children}>
                {(body) => <div class="acme-drawer__body">{body()}</div>}
              </Show>
              <Show when={props.actions}>
                {(actions) => <div class="acme-drawer__actions">{actions()}</div>}
              </Show>
            </section>
          </div>
        </TriggerContext>
      </Portal>
    </Show>
  );
}
