import {
  classes,
  isControlled,
  rootPart,
  type SwitchBaseProps,
  switchClass,
  switchLabelClass,
  switchThumbClass,
  switchTrackClass,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";
import { composeRefs, createControllable, resetWithForm } from "./controllable.ts";
import { keepChecked } from "./controlled.ts";
import { type RootProps, rootAttributes } from "./root.ts";

export type SwitchProps = SwitchBaseProps &
  RootProps & {
    onChange?: (checked: boolean) => void;
    onFocus?: JSX.FocusEventHandler<HTMLInputElement, FocusEvent>;
    onBlur?: JSX.FocusEventHandler<HTMLInputElement, FocusEvent>;
    /** The native checkbox, which has the switch role. */
    ref?: JSX.Ref<HTMLInputElement>;
  };

const ROOT = rootPart("Switch");

/**
 * Turns a setting on or off, and takes effect at once. For a choice that is applied later,
 * with a form, use a Checkbox.
 *
 * It is a native checkbox with the switch role, so the keyboard, forms and screen readers
 * treat it as one. The input is hidden and the track is drawn beside it. Without `checked` it
 * keeps its own state, from `defaultChecked`.
 */
export function Switch(props: SwitchProps) {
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
  return (
    <label
      {...rootAttributes(props)}
      class={classes(ROOT, switchClass, props.class)}
      style={props.style}
    >
      <input
        ref={composeRefs(
          (element) => (input = element),
          () => props.ref,
        )}
        type="checkbox"
        role="switch"
        aria-checked={checked.value() ? "true" : "false"}
        aria-label={props["aria-label"]}
        class="peer sr-only"
        checked={checked.value()}
        defaultChecked={controlled() ? checked.value() : defaultChecked()}
        name={props.name}
        disabled={props.disabled}
        onChange={(event) => {
          checked.set(event.currentTarget.checked);
          keepChecked(event.currentTarget, checked.value);
        }}
        onFocus={(event) => props.onFocus?.(event)}
        onBlur={(event) => props.onBlur?.(event)}
      />
      <span class={switchTrackClass}>
        <span class={switchThumbClass} />
      </span>
      <Show when={props.label}>
        <span class={switchLabelClass}>{props.label}</span>
      </Show>
    </label>
  );
}
