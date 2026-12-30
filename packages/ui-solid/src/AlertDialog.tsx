import {
  ALERT_DIALOG_PARTS,
  type AlertDialogBaseProps,
  alertDialogOptions,
  buttonClass,
  captureFocusOrigin,
  classes,
  dialogMachine,
  focusOnClose,
  rootPart,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, onSettled, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { AlertDialogTone } from "@acme/ui-core";

export type AlertDialogProps = AlertDialogBaseProps &
  RootProps & {
    onConfirm?: () => void;
    onCancel?: () => void;
    onOpenChange?: (open: boolean) => void;
  };

const ROOT = rootPart("AlertDialog");

/**
 * Modal confirmation dialog for important or destructive actions. Blocks accidental scrim
 * dismissal and moves initial focus to the safe cancel button. The focus stays inside, and returns
 * to where it was when it closes.
 */
export function AlertDialog(props: AlertDialogProps) {
  const defaults = useDefaults("AlertDialog");
  const labels = useLabels();
  const id = createUniqueId();
  let surface: HTMLDivElement | undefined;
  let cancelButton: HTMLButtonElement | undefined;
  let opener: HTMLElement | null = null;
  let wasOpen = false;

  const tone = () => props.tone ?? defaults().tone ?? "default";
  const confirmLabel = () => props.confirmLabel ?? labels().confirm;
  const cancelLabel = () => props.cancelLabel ?? labels().cancel;
  const loading = () => props.loading ?? false;

  const handleCancel = () => {
    if (loading()) return;
    props.onCancel?.();
    props.onOpenChange?.(false);
  };

  const handleConfirm = () => {
    if (loading()) return;
    props.onConfirm?.();
  };

  onSettled(() => {
    trackPointerFocus();
  });
  createEffect(
    () => props.open,
    (isOpen) => {
      if (isOpen && !wasOpen) opener = captureFocusOrigin(surface);
      wasOpen = isOpen;
    },
  );
  const service = useMachine(dialogMachine, () => ({
    id,
    ...alertDialogOptions({ open: props.open, loading: loading(), cancel: handleCancel }),
    initialFocusEl: () => cancelButton ?? null,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => focusOnClose(opener, props.returnFocus),
  }));
  const api = createMemo(() => dialog.connect(service, normalizeProps));
  const isOpen = createMemo(() => api().open);

  return (
    <Show when={isOpen()}>
      <Portal>
        <div {...rootAttributes(props)} class={classes(ROOT, props.class)} style={props.style}>
          {/* A press on the scrim keeps the focus in the dialog, which it leaves open.
              `data-inert-ignore` keeps the scrim from turning inert with the page, which a
              press goes through. */}
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
          <div
            {...api().getBackdropProps()}
            data-inert-ignore=""
            onMouseDown={(event) => event.preventDefault()}
            class={ALERT_DIALOG_PARTS.backdrop}
          />
          <div {...api().getPositionerProps()} class={ALERT_DIALOG_PARTS.positioner}>
            <div
              {...api().getContentProps()}
              ref={(element) => (surface = element)}
              class={ALERT_DIALOG_PARTS.surface}
            >
              <div class={ALERT_DIALOG_PARTS.header}>
                <h2 {...api().getTitleProps()} class={ALERT_DIALOG_PARTS.title}>
                  {props.title}
                </h2>
                <Show when={props.description}>
                  <p {...api().getDescriptionProps()} class={ALERT_DIALOG_PARTS.description}>
                    {props.description}
                  </p>
                </Show>
              </div>
              <div class={ALERT_DIALOG_PARTS.actions}>
                {/* While it loads the buttons only say that they are disabled: the native
                    attribute, which is all a Button has, would drop the focus of the person who
                    has just pressed one. */}
                <button
                  ref={(element) => (cancelButton = element)}
                  type="button"
                  class={buttonClass({ variant: "secondary", size: "md" })}
                  aria-disabled={loading() ? "true" : undefined}
                  onClick={handleCancel}
                >
                  {cancelLabel()}
                </button>
                <button
                  type="button"
                  class={buttonClass({
                    variant: tone() === "danger" ? "danger" : "primary",
                    size: "md",
                  })}
                  aria-disabled={loading() ? "true" : undefined}
                  onClick={handleConfirm}
                >
                  {confirmLabel()}
                </button>
              </div>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
}
