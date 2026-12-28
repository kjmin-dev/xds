import { leaveEscapeToFields } from "./escape.ts";

export type AlertDialogTone = "default" | "danger";

export type AlertDialogBaseProps = {
  open: boolean;
  title: string;
  description?: string;
  tone?: AlertDialogTone;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  /**
   * Gives what takes the focus as it closes, in place of the control that opened it: for a dialog
   * that removes that control, such as one that deletes a row, the next row. Asked once it has
   * closed; giving nothing leaves the focus to the control that opened it.
   */
  returnFocus?: () => HTMLElement | null | undefined;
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

/**
 * What every library gives Zag's dialog machine for an AlertDialog, beside its id and the elements
 * the focus goes to: the cancel button first, and as it closes what had the focus before.
 *
 * Escape cancels, and a press on the scrim does not. While it loads nothing answers, and Zag still
 * keeps Escape from the dialog it is over. `cancel` is what the cancel button does.
 */
export function alertDialogOptions({
  open,
  loading = false,
  cancel,
}: Pick<AlertDialogBaseProps, "open" | "loading"> & { cancel: () => void }) {
  return {
    role: "alertdialog" as const,
    open,
    onOpenChange: (details: { open: boolean }) => {
      if (!details.open) cancel();
    },
    closeOnEscape: !loading,
    closeOnInteractOutside: false,
    onEscapeKeyDown: leaveEscapeToFields,
  };
}
