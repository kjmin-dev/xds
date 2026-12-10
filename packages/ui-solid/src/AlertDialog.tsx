import { ALERT_DIALOG_PARTS, type AlertDialogBaseProps, classes, rootPart } from "@acme/ui-core";
import { createEffect, createUniqueId, onCleanup, Show } from "solid-js";
import { Button } from "./Button.tsx";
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

export function AlertDialog(props: AlertDialogProps) {
  const defaults = useDefaults("AlertDialog");
  const labels = useLabels();
  const titleId = createUniqueId();
  const descriptionId = createUniqueId();
  let cancelWrap: HTMLDivElement | undefined;

  const tone = () => props.tone ?? defaults().tone ?? "default";
  const confirmLabel = () => props.confirmLabel ?? labels().confirm;
  const cancelLabel = () => props.cancelLabel ?? labels().cancel;
  const loading = () => props.loading ?? false;

  createEffect(
    () => [props.open, loading()] as const,
    ([isOpen, isLoading]) => {
      if (!isOpen) return;
      cancelWrap?.querySelector("button")?.focus();
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape" && !isLoading) {
          event.preventDefault();
          props.onCancel?.();
          props.onOpenChange?.(false);
        }
      };
      window.addEventListener("keydown", onKeyDown);
      onCleanup(() => window.removeEventListener("keydown", onKeyDown));
    },
  );

  const handleCancel = () => {
    if (loading()) return;
    props.onCancel?.();
    props.onOpenChange?.(false);
  };

  const handleConfirm = () => {
    if (loading()) return;
    props.onConfirm?.();
  };

  return (
    <Show when={props.open}>
      <Portal>
        <div {...rootAttributes(props)} class={classes(ROOT, props.class)} style={props.style}>
          <div class={ALERT_DIALOG_PARTS.backdrop} aria-hidden="true" />
          <div class={ALERT_DIALOG_PARTS.positioner}>
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={titleId}
              aria-describedby={props.description ? descriptionId : undefined}
              class={ALERT_DIALOG_PARTS.surface}
            >
              <div class={ALERT_DIALOG_PARTS.header}>
                <h2 id={titleId} class={ALERT_DIALOG_PARTS.title}>
                  {props.title}
                </h2>
                <Show when={props.description}>
                  <p id={descriptionId} class={ALERT_DIALOG_PARTS.description}>
                    {props.description}
                  </p>
                </Show>
              </div>
              <div class={ALERT_DIALOG_PARTS.actions}>
                <div
                  ref={(el) => {
                    cancelWrap = el;
                  }}
                >
                  <Button variant="secondary" size="md" disabled={loading()} onPress={handleCancel}>
                    {cancelLabel()}
                  </Button>
                </div>
                <Button
                  variant={tone() === "danger" ? "danger" : "primary"}
                  size="md"
                  disabled={loading()}
                  onPress={handleConfirm}
                >
                  {confirmLabel()}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Portal>
    </Show>
  );
}
