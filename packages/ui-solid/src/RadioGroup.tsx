import { classes, isControlled, type RadioGroupBaseProps } from "@acme/ui-core";
import { createUniqueId, For, Show } from "solid-js";
import { createControllable, resetWithForm } from "./controllable.ts";
import { keepChecked } from "./controlled.ts";
import { type RootProps, rootAttributes } from "./root.ts";

export type { RadioOption } from "@acme/ui-core";

export type RadioGroupProps<Value extends string = string> = RadioGroupBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
  };

/**
 * One choice among a few, applied later with the form it belongs to. For a choice that takes
 * effect at once among two to four options, a SegmentedControl is the usual pick.
 *
 * The chosen option has a dot and a thicker ring, so the choice does not depend on color. The
 * options are native radio buttons, hidden and drawn beside, in a group named by the legend:
 * the arrow keys move between them, and the error is tied to the group and announced.
 *
 * Without `value` it keeps its own choice, from `defaultValue`. Given `value`, even as
 * `undefined`, it shows that.
 */
export function RadioGroup<Value extends string = string>(props: RadioGroupProps<Value>) {
  const id = createUniqueId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const invalid = () => props.error !== undefined;
  let group!: HTMLDivElement;
  const controlled = () => isControlled(props, "value");
  const value = createControllable<Value | undefined>({
    controlled,
    value: () => props.value,
    defaultValue: () => props.defaultValue,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  resetWithForm(() => group, controlled, value.reset);
  return (
    <div
      {...rootAttributes(props)}
      ref={(element) => (group = element)}
      role="radiogroup"
      aria-labelledby={labelId}
      aria-describedby={invalid() ? errorId : undefined}
      aria-invalid={invalid() ? "true" : undefined}
      aria-disabled={props.disabled ? "true" : undefined}
      aria-orientation="vertical"
      class={classes("acme-radio-group", props.class)}
      style={props.style}
    >
      <span id={labelId} class="acme-radio-group__label">
        {props.label}
      </span>
      <div class="acme-radio-group__options">
        <For each={props.options}>
          {(option, index) => (
            <label class="acme-radio-group__option">
              <input
                type="radio"
                class="acme-radio-group__input sr-only"
                // Radios group by name, which is what makes the arrow keys move between them.
                name={props.name ?? id}
                // Outside every form, a form submits nothing under a name the app did not give.
                form={props.name === undefined ? "" : undefined}
                value={option.value}
                checked={option.value === value.value()}
                defaultChecked={
                  option.value === (controlled() ? value.value() : props.defaultValue)
                }
                disabled={props.disabled || option.disabled}
                // The description is inside the pressable row, so the row's text would name the
                // radio together with it. The label alone names it; the description describes it.
                aria-labelledby={`${id}-${index()}`}
                aria-describedby={
                  [
                    option.description ? `${id}-${index()}-description` : undefined,
                    invalid() ? errorId : undefined,
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                // oxlint-disable-next-line jsx-a11y/role-supports-aria-props -- on each radio as well as the group, so it is heard on the radio that has focus
                aria-invalid={invalid() ? "true" : undefined}
                onChange={() => {
                  value.set(option.value);
                  // The browser moved the dot already; where the parent kept the old value, it
                  // goes back, on every radio of the group.
                  for (const input of group.querySelectorAll("input")) {
                    keepChecked(input, () => input.value === value.value());
                  }
                }}
              />
              <span class="acme-radio-group__row">
                <span class="acme-radio-group__circle-line">
                  <span class="acme-radio-group__circle">
                    <span class="acme-radio-group__dot" />
                  </span>
                </span>
                <span class="acme-radio-group__words">
                  <span id={`${id}-${index()}`} class="acme-radio-group__text">
                    {option.label}
                  </span>
                  <Show when={option.description}>
                    <span id={`${id}-${index()}-description`} class="acme-radio-group__description">
                      {option.description}
                    </span>
                  </Show>
                </span>
              </span>
            </label>
          )}
        </For>
      </div>
      {/* The region is there before the error is, so that the error is announced when it
          appears. Empty, it takes no room. */}
      <div aria-live="polite">
        <Show when={invalid()}>
          <span id={errorId} class="acme-radio-group__error">
            {props.error}
          </span>
        </Show>
      </div>
    </div>
  );
}
