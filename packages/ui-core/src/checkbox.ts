import { PEER_FOCUS } from "./switch.ts";

export { switchClass as checkboxClass, switchLabelClass as checkboxLabelClass } from "./switch.ts";

/** Checkbox's props in every framework, short of `onChange`. */
export type CheckboxBaseProps = {
  /** Leave it out for a checkbox that keeps its own state, from `defaultChecked`. */
  checked?: boolean;
  /** Whether a checkbox that keeps its own state starts checked. */
  defaultChecked?: boolean;
  /**
   * Shows a dash in place of the check and reports the checkbox as mixed, whatever `checked`
   * is: a checkbox for a group of which some are checked. The app keeps it: a press still
   * reports the opposite of `checked`, and the app clears it in `onChange`. Leave `checked`
   * false with it, so that a press checks the whole group.
   */
  indeterminate?: boolean;
  /** Shown beside the box. Pressing it toggles too. */
  label?: string;
  /** Names the checkbox for assistive technology when there is no visible label. */
  "aria-label"?: string;
  name?: string;
  disabled?: boolean;
};

/**
 * The box, drawn beside the hidden input. The outline is what makes an empty box visible; a
 * filled one does not need it.
 */
export const checkboxBoxClass = `flex size-acme-checkbox shrink-0 items-center justify-center rounded-acme-sm border-2 border-acme-checkbox-border text-acme-checkbox-mark peer-checked:border-0 peer-checked:bg-acme-checkbox-background-checked peer-indeterminate:border-0 peer-indeterminate:bg-acme-checkbox-background-checked peer-disabled:border-0 peer-disabled:bg-acme-checkbox-disabled-background peer-disabled:text-acme-checkbox-disabled-mark *:opacity-0 peer-checked:*:opacity-100 peer-indeterminate:*:opacity-100 forced-colors:peer-checked:bg-[Highlight] forced-colors:peer-checked:text-[HighlightText] forced-colors:peer-indeterminate:bg-[Highlight] forced-colors:peer-indeterminate:text-[HighlightText] forced-colors:peer-disabled:border-2 forced-colors:peer-disabled:border-[GrayText] forced-colors:peer-disabled:text-[GrayText] ${PEER_FOCUS}`;

/** The mark inside the box: a 16 by 16 path, `checkboxMark()`. */
export const checkboxMarkClass = "size-3/4";

/** The path of the check mark, in a `0 0 16 16` view box. */
export const CHECKBOX_MARK = "m3.5 8.5 3 3 6-7";

/** The path of the dash of an indeterminate checkbox, in the check mark's view box. */
export const CHECKBOX_DASH = "M4 8h8";

/**
 * The path a checkbox draws: the dash while it is indeterminate, the check otherwise. The box
 * shows it while the native input is checked or indeterminate.
 */
export const checkboxMark = (indeterminate: boolean | undefined) =>
  indeterminate ? CHECKBOX_DASH : CHECKBOX_MARK;
