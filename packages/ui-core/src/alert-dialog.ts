export type AlertDialogTone = "default" | "danger";

export type AlertDialogBaseProps = {
  open: boolean;
  title: string;
  description?: string;
  tone?: AlertDialogTone;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
};

export const ALERT_DIALOG_PARTS = {
  root: "acme-alert-dialog",
  backdrop: "acme-alert-dialog__backdrop",
  positioner: "acme-alert-dialog__positioner",
  surface: "acme-alert-dialog__surface",
  header: "acme-alert-dialog__header",
  title: "acme-alert-dialog__title",
  description: "acme-alert-dialog__description",
  actions: "acme-alert-dialog__actions",
} as const;
