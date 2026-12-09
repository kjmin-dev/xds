import {
  ALERT_DIALOG_PARTS,
  type AlertDialogBaseProps,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useEffect, useId, useRef } from "react";
import { Button } from "./Button.tsx";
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
 * dismissal and moves initial focus to the safe cancel button.
 */
export function AlertDialog(props: AlertDialogProps) {
  const defaults = useDefaults("AlertDialog");
  const labels = useLabels();
  const {
    open,
    title,
    description,
    loading = false,
    onConfirm,
    onCancel,
    onOpenChange,
    className,
    style,
  } = props;
  const tone = props.tone ?? defaults.tone ?? "default";
  const confirmLabel = props.confirmLabel ?? labels.confirm;
  const cancelLabel = props.cancelLabel ?? labels.cancel;

  const titleId = useId();
  const descriptionId = useId();
  const cancelWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const cancelButton = cancelWrapRef.current?.querySelector("button");
    cancelButton?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        event.preventDefault();
        onCancel?.();
        onOpenChange?.(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onCancel, onOpenChange]);

  if (!open) return null;

  const handleCancel = () => {
    if (loading) return;
    onCancel?.();
    onOpenChange?.(false);
  };

  const handleConfirm = () => {
    if (loading) return;
    onConfirm?.();
  };

  return (
    <Portal>
      <div
        {...rootAttributes(props)}
        className={classes(rootPart("AlertDialog"), className)}
        style={style}
      >
        <div className={ALERT_DIALOG_PARTS.backdrop} aria-hidden="true" />
        <div className={ALERT_DIALOG_PARTS.positioner}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            className={ALERT_DIALOG_PARTS.surface}
          >
            <div className={ALERT_DIALOG_PARTS.header}>
              <h2 id={titleId} className={ALERT_DIALOG_PARTS.title}>
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className={ALERT_DIALOG_PARTS.description}>
                  {description}
                </p>
              )}
            </div>
            <div className={ALERT_DIALOG_PARTS.actions}>
              <div ref={cancelWrapRef}>
                <Button variant="secondary" size="md" disabled={loading} onPress={handleCancel}>
                  {cancelLabel}
                </Button>
              </div>
              <Button
                variant={tone === "danger" ? "danger" : "primary"}
                size="md"
                disabled={loading}
                onPress={handleConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}
