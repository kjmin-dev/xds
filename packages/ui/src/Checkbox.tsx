import {
  CHECKBOX_MARK,
  type CheckboxBaseProps,
  checkboxBoxClass,
  checkboxClass,
  checkboxLabelClass,
  checkboxMarkClass,
  classes,
  isControlled,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type FocusEvent, type Ref, useRef } from "react";
import { composeRefs, useControllable, useFormReset } from "./controllable.ts";
import type { RootProps } from "./root.ts";

export type CheckboxProps = CheckboxBaseProps &
  RootProps & {
    onChange?: (checked: boolean) => void;
    onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
    onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
    /** The native checkbox. */
    ref?: Ref<HTMLInputElement>;
  };

/**
 * A choice that is applied later, with the form it belongs to. A native checkbox: the input is
 * hidden and the box is drawn beside it. Without `checked` it keeps its own state, from
 * `defaultChecked`.
 */
export function Checkbox(props: CheckboxProps) {
  const {
    checked: given,
    defaultChecked = false,
    onChange,
    onFocus,
    onBlur,
    ref,
    label,
    name,
    disabled = false,
    className,
    style,
    "aria-label": ariaLabel,
  } = props;
  const controlled = isControlled(props, "checked");
  const [checked, setChecked, reset] = useControllable(controlled, given, defaultChecked, onChange);
  const inputRef = useRef<HTMLInputElement>(null);
  useFormReset(inputRef, controlled, reset);
  return (
    <label
      {...rootAttributes(props)}
      className={classes(rootPart("Checkbox"), checkboxClass, className)}
      style={style}
    >
      <input
        ref={composeRefs(inputRef, ref)}
        aria-label={ariaLabel}
        type="checkbox"
        className="peer sr-only"
        checked={checked ?? false}
        disabled={disabled}
        onChange={(event) => setChecked(event.target.checked)}
        onFocus={onFocus}
        onBlur={onBlur}
        {...(name ? { name } : {})}
      />
      <span className={checkboxBoxClass}>
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={checkboxMarkClass}>
          <path
            d={CHECKBOX_MARK}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {label && <span className={checkboxLabelClass}>{label}</span>}
    </label>
  );
}
