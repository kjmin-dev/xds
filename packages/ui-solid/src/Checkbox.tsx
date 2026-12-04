import {
  type CheckboxBaseProps,
  checkboxBoxClass,
  checkboxClass,
  checkboxLabelClass,
  checkboxMark,
  checkboxMarkClass,
  classes,
  isControlled,
  rootPart,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { createEffect, Show } from "solid-js";
import { composeRefs, createControllable, resetWithForm } from "./controllable.ts";
import { keepChecked } from "./controlled.ts";
import { type RootProps, rootAttributes } from "./root.ts";

export type CheckboxProps = CheckboxBaseProps &
  RootProps & {
    onChange?: (checked: boolean) => void;
    onFocus?: JSX.FocusEventHandler<HTMLInputElement, FocusEvent>;
    onBlur?: JSX.FocusEventHandler<HTMLInputElement, FocusEvent>;
    /** The native checkbox. */
    ref?: JSX.Ref<HTMLInputElement>;
  };

const ROOT = rootPart("Checkbox");

/**
 * A choice that is applied later, with the form it belongs to. A native checkbox: the input is
 * hidden and the box is drawn beside it. Without `checked` it keeps its own state, from
 * `defaultChecked`. With `indeterminate` it shows a dash and is reported as mixed.
 */
export function Checkbox(props: CheckboxProps) {
  const controlled = () => isControlled(props, "checked");
  const defaultChecked = () => props.defaultChecked ?? false;
  const checked = createControllable({
    controlled,
    value: () => props.checked ?? false,
    defaultValue: defaultChecked,
    onChange: (next) => props.onChange?.(next),
  });
  let input: HTMLInputElement | undefined;
  resetWithForm(() => input, controlled, checked.reset);
  const indeterminate = () => props.indeterminate ?? false;
  // A property of the native input, with no attribute: it is what reports the box as mixed.
  createEffect(indeterminate, (value) => {
    if (input) input.indeterminate = value;
  });
  return (
    <label
      {...rootAttributes(props)}
      class={classes(ROOT, checkboxClass, props.class)}
      style={props.style}
    >
      <input
        ref={composeRefs(
          (element) => (input = element),
          () => props.ref,
        )}
        type="checkbox"
        aria-label={props["aria-label"]}
        class="peer sr-only"
        checked={checked.value()}
        defaultChecked={controlled() ? checked.value() : defaultChecked()}
        disabled={props.disabled}
        name={props.name || undefined}
        onChange={(event) => {
          // A press clears it on the input; it stays until the app clears it.
          event.currentTarget.indeterminate = indeterminate();
          checked.set(event.currentTarget.checked);
          keepChecked(event.currentTarget, checked.value);
        }}
        onFocus={(event) => props.onFocus?.(event)}
        onBlur={(event) => props.onBlur?.(event)}
      />
      <span class={checkboxBoxClass}>
        <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" class={checkboxMarkClass}>
          <path
            d={checkboxMark(indeterminate())}
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </span>
      <Show when={props.label}>
        <span class={checkboxLabelClass}>{props.label}</span>
      </Show>
    </label>
  );
}
