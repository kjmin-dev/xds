import {
  classes,
  isControlled,
  rootAttributes,
  rootPart,
  type SwitchBaseProps,
  switchClass,
  switchLabelClass,
  switchThumbClass,
  switchTrackClass,
} from "@acme/ui-core";
import { type FocusEvent, type Ref, useRef } from "react";
import { composeRefs, useControllable, useFormReset } from "./controllable.ts";
import type { RootProps } from "./root.ts";

export type SwitchProps = SwitchBaseProps &
  RootProps & {
    onChange?: (checked: boolean) => void;
    onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
    onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
    /** The native checkbox with the switch role. */
    ref?: Ref<HTMLInputElement>;
  };

/**
 * Turns a setting on or off, and takes effect at once. For a choice that is applied later,
 * with a form, use a Checkbox.
 *
 * It is a native checkbox with the switch role, so the keyboard, forms and screen readers
 * treat it as one. The input is hidden and the track is drawn beside it. Without `checked` it
 * keeps its own state, from `defaultChecked`.
 */
export function Switch(props: SwitchProps) {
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
  const [current, setChecked, reset] = useControllable(controlled, given, defaultChecked, onChange);
  // Given as `undefined`, `checked` holds the switch off: React leaves a checkbox whose `checked`
  // is `undefined` to the browser.
  const checked = current ?? false;
  const inputRef = useRef<HTMLInputElement>(null);
  useFormReset(inputRef, controlled, reset);
  return (
    <label
      {...rootAttributes(props)}
      className={classes(rootPart("Switch"), switchClass, className)}
      style={style}
    >
      <input
        ref={composeRefs(inputRef, ref)}
        aria-label={ariaLabel}
        type="checkbox"
        role="switch"
        aria-checked={checked}
        className="peer sr-only"
        checked={checked}
        name={name}
        disabled={disabled}
        onChange={(event) => setChecked(event.target.checked)}
        onFocus={onFocus}
        onBlur={onBlur}
      />
      <span className={switchTrackClass}>
        <span className={switchThumbClass} />
      </span>
      {label && <span className={switchLabelClass}>{label}</span>}
    </label>
  );
}
