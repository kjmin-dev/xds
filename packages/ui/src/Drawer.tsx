import {
  captureFocusOrigin,
  classes,
  dialogMachine,
  focusOnClose,
  focusOnOpen,
  type DrawerBaseProps,
  overlayDismissable,
  rootAttributes,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef } from "react";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { TriggerContext } from "./trigger.ts";

/** `className` and `style` are for the dialog's panel, not for the backdrop around it. */
export type DrawerProps = DrawerBaseProps &
  RootProps & {
    /** Called on Escape and on a press outside the dialog. Set `open` to false in it. */
    onClose: () => void;
    /** The body, between the description and the actions. It scrolls when it is too tall. */
    children?: ReactNode;
    /** Buttons, in a row at the end edge. Put the main action last. */
    actions?: ReactNode;
  };

/**
 * A window that interrupts the screen for a confirmation or a short task. Everything behind it
 * is dimmed and cannot be reached until it closes.
 *
 * It is a modal dialog named by its title and described by its description. Focus moves into
 * it, stays inside it, and returns to where it was when it closes.
 */
export function Drawer(props: DrawerProps) {
  const {
    open,
    onClose,
    title,
    description,
    children,
    actions,
    dismissible = true,
    dismissOnPressOutside = true,
    returnFocus,
    className,
    style,
  } = props;
  const labels = useLabels();
  const backdrop = useRef<HTMLDivElement>(null);
  const positioner = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    trackPointerFocus();
  }, []);
  useLayoutEffect(() => {
    if (open && !wasOpen.current) opener.current = captureFocusOrigin(content.current);
    wasOpen.current = open;
  }, [open]);
  const service = useMachine(dialogMachine, {
    id: useId(),
    // The panel's id is the app's when it gives one, and what points at the panel follows it.
    ids: { content: props.id },
    open,
    onOpenChange: (details) => {
      if (!details.open) onClose();
    },
    dismissable: overlayDismissable({ dismissible, dismissOnPressOutside }),
    // The dialog itself rather than its first field or button: a screen reader then reads the
    // title and the description first. A field that takes the focus as it is drawn keeps it.
    initialFocusEl: () => focusOnOpen(content.current),
    // In WebKit a pointer click on a button leaves focus on document.body, so Zag would have
    // nothing to return to on close unless we supply the control that opened the dialog.
    finalFocusEl: () => focusOnClose(opener.current, returnFocus),
  });
  const api = dialog.connect(service, normalizeProps);
  const present = usePresence(api.open, () => [backdrop.current, positioner.current]);
  if (!present) return null;
  return (
    <Portal>
      {/* Nothing inside opens an overlay from a control outside it. */}
      <TriggerContext value={null}>
        {/* A press on the scrim keeps the focus in the dialog: a dialog that cannot be dismissed
          stays open, and the focus would go to the page. `data-inert-ignore` keeps the scrim from
          turning inert with the page, which a press goes through. The backdrop and the dialog
          stay shown until their exit animation ends; Zag would hide them as the dialog closes. */}
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
        <div
          {...api.getBackdropProps()}
          data-inert-ignore=""
          ref={backdrop}
          hidden={false}
          onMouseDown={(event) => event.preventDefault()}
          className="acme-drawer__backdrop"
        />
        <div {...api.getPositionerProps()} ref={positioner} className="acme-drawer__positioner">
          <section
            {...mergeProps(api.getContentProps(), {
              ...rootAttributes(props),
              className: classes("acme-drawer", className),
              style,
            })}
            ref={content}
            data-side={props.side ?? "end"}
            hidden={false}
          >
            {dismissible && (
              <button
                type="button"
                {...api.getCloseTriggerProps()}
                aria-label={props.closeLabel ?? labels.close}
                className="acme-drawer__close"
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
            <h2 {...api.getTitleProps()} className="acme-drawer__title">
              {title}
            </h2>
            {description && (
              <p {...api.getDescriptionProps()} className="acme-drawer__description">
                {description}
              </p>
            )}
            {children != null && <div className="acme-drawer__body">{children}</div>}
            {actions != null && <div className="acme-drawer__actions">{actions}</div>}
          </section>
        </div>
      </TriggerContext>
    </Portal>
  );
}
