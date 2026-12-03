import {
  type CheckboxBaseProps,
  checkboxBoxClass,
  checkboxClass,
  checkboxLabelClass,
  checkboxMark,
  checkboxMarkClass,
  classes,
  isControlled,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { type FocusEvent, type Ref, useEffect, useRef } from "react";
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
 * `defaultChecked`. With `indeterminate` it shows a dash and is reported as mixed.
 */
export function Checkbox(props: CheckboxProps) {
  const {
    checked: given,
    defaultChecked = false,
    indeterminate = false,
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
  // A property of the native input, with no attribute: it is what reports the box as mixed.
  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);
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
        onChange={(event) => {
          // A press clears it on the input; it stays until the app clears it.
          event.target.indeterminate = indeterminate;
          setChecked(event.target.checked);
        }}
        onFocus={onFocus}
        onBlur={onBlur}
        {...(name ? { name } : {})}
      />
      <span className={checkboxBoxClass}>
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={checkboxMarkClass}>
          <path
            d={checkboxMark(indeterminate)}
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
