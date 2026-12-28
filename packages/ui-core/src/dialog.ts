/** Dialog's props in every framework, short of `onClose`, its body and its actions. */
export type DialogBaseProps = {
  /** Whether the dialog is shown. It never closes itself: this decides. */
  open: boolean;
  title: string;
  description?: string;
  /**
   * Set it to false for a question that must be answered: Escape and a press outside then do
   * nothing, and only an action closes the dialog.
   */
  dismissible?: boolean;
  /**
   * Set it to false to keep a press outside from closing it while Escape and its own controls
   * still do: for a form that a stray press should not lose. It changes nothing once
   * `dismissible` is false.
   */
  dismissOnPressOutside?: boolean;
  /**
   * Gives what takes the focus as it closes, in place of the control that opened it: for a dialog
   * that removes that control, such as one that deletes a row, the next row. Asked once it has
   * closed; giving nothing leaves the focus to the control that opened it.
   */
  returnFocus?: () => HTMLElement | null | undefined;
};
