import {
  ALERT_DIALOG_PARTS,
  type AlertDialogBaseProps,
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
import { normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import type { RootProps } from "./root.ts";

export type { AlertDialogTone } from "@acme/ui-core";

export type AlertDialogProps = AlertDialogBaseProps &
  RootProps & {
    onConfirm?: () => void;
    onCancel?: () => void;
    onOpenChange?: (open: boolean) => void;
  };

/**
 * Modal confirmation dialog for important or destructive actions. Blocks accidental scrim
 * dismissal and moves initial focus to the safe cancel button. The focus stays inside, and returns
 * to where it was when it closes.
 */
export function AlertDialog(props: AlertDialogProps) {
  const defaults = useDefaults("AlertDialog");
  const labels = useLabels();
  const {
    open,
    title,
    description,
    loading = false,
    returnFocus,
    onConfirm,
    onCancel,
    onOpenChange,
    className,
    style,
  } = props;
  const tone = props.tone ?? defaults.tone ?? "default";
  const confirmLabel = props.confirmLabel ?? labels.confirm;
  const cancelLabel = props.cancelLabel ?? labels.cancel;

  const surface = useRef<HTMLDivElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  const handleCancel = () => {
    if (loading) return;
    onCancel?.();
    onOpenChange?.(false);
  };

  const handleConfirm = () => {
    if (loading) return;
    onConfirm?.();
  };

  useEffect(() => {
    trackPointerFocus();
  }, []);
  useLayoutEffect(() => {
    if (open && !wasOpen.current) opener.current = captureFocusOrigin(surface.current);
    wasOpen.current = open;
  }, [open]);
  const service = useMachine(dialogMachine, {
    id: useId(),
    ...alertDialogOptions({ open, loading, cancel: handleCancel }),
    initialFocusEl: () => cancelButton.current,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => focusOnClose(opener.current, returnFocus),
  });
  const api = dialog.connect(service, normalizeProps);
  if (!api.open) return null;

  return (
    <Portal>
      <div
        {...rootAttributes(props)}
        className={classes(rootPart("AlertDialog"), className)}
        style={style}
      >
        {/* A press on the scrim keeps the focus in the dialog, which it leaves open.
          `data-inert-ignore` keeps the scrim from turning inert with the page, which a press
          goes through. */}
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
        <div
          {...api.getBackdropProps()}
          data-inert-ignore=""
          onMouseDown={(event) => event.preventDefault()}
          className={ALERT_DIALOG_PARTS.backdrop}
        />
        <div {...api.getPositionerProps()} className={ALERT_DIALOG_PARTS.positioner}>
          <div {...api.getContentProps()} ref={surface} className={ALERT_DIALOG_PARTS.surface}>
            <div className={ALERT_DIALOG_PARTS.header}>
              <h2 {...api.getTitleProps()} className={ALERT_DIALOG_PARTS.title}>
                {title}
              </h2>
              {description && (
                <p {...api.getDescriptionProps()} className={ALERT_DIALOG_PARTS.description}>
                  {description}
                </p>
              )}
            </div>
            <div className={ALERT_DIALOG_PARTS.actions}>
              {/* While it loads the buttons only say that they are disabled: the native attribute,
                  which is all a Button has, would drop the focus of the person who has just pressed
                  one. */}
              <button
                ref={cancelButton}
                type="button"
                className={buttonClass({ variant: "secondary", size: "md" })}
                aria-disabled={loading || undefined}
                onClick={handleCancel}
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                className={buttonClass({
                  variant: tone === "danger" ? "danger" : "primary",
                  size: "md",
                })}
                aria-disabled={loading || undefined}
                onClick={handleConfirm}
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}
