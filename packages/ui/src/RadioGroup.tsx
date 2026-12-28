import { classes, isControlled, type RadioGroupBaseProps, rootAttributes } from "@acme/ui-core";
import { useId, useRef } from "react";
import { useControllable, useFormReset } from "./controllable.ts";
import type { RootProps } from "./root.ts";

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
 * Without `value` it keeps its own choice, from `defaultValue`, and a reset of its form puts
 * that back.
 */
export function RadioGroup<Value extends string = string>(props: RadioGroupProps<Value>) {
  const {
    label,
    options,
    value: given,
    defaultValue,
    onChange,
    disabled = false,
    error,
    name,
    className,
    style,
  } = props;
  const controlled = isControlled(props, "value");
  const [value, setValue, reset] = useControllable<Value | undefined>(
    controlled,
    given,
    defaultValue,
    // A change always chooses an option.
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const root = useRef<HTMLDivElement>(null);
  useFormReset(root, controlled, reset);
  const id = useId();
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const invalid = error !== undefined;
  return (
    <div
      {...rootAttributes(props)}
      ref={root}
      role="radiogroup"
      aria-labelledby={labelId}
      aria-describedby={invalid ? errorId : undefined}
      aria-invalid={invalid || undefined}
      aria-disabled={disabled || undefined}
      aria-orientation="vertical"
      className={classes("acme-radio-group", className)}
      style={style}
    >
      <span id={labelId} className="acme-radio-group__label">
        {label}
      </span>
      <div className="acme-radio-group__options">
        {options.map((option, index) => (
          <label key={option.value} className="acme-radio-group__option">
            <input
              type="radio"
              className="acme-radio-group__input sr-only"
              // Radios group by name, which is what makes the arrow keys move between them.
              name={name ?? id}
              // Outside every form, a form submits nothing under a name the app did not give.
              form={name === undefined ? "" : undefined}
              value={option.value}
              checked={option.value === value}
              disabled={disabled || option.disabled}
              // The description is inside the pressable row, so the row's text would name the
              // radio together with it. The label alone names it; the description describes it.
              aria-labelledby={`${id}-${index}`}
              aria-describedby={ids(
                option.description ? `${id}-${index}-description` : undefined,
                invalid ? errorId : undefined,
              )}
              // oxlint-disable-next-line jsx-a11y/role-supports-aria-props -- on each radio as well as the group, so it is heard on the radio that has focus
              aria-invalid={invalid || undefined}
              onChange={() => setValue(option.value)}
            />
            <span className="acme-radio-group__row">
              <span className="acme-radio-group__circle-line">
                <span className="acme-radio-group__circle">
                  <span className="acme-radio-group__dot" />
                </span>
              </span>
              <span className="acme-radio-group__words">
                <span id={`${id}-${index}`} className="acme-radio-group__text">
                  {option.label}
                </span>
                {option.description && (
                  <span id={`${id}-${index}-description`} className="acme-radio-group__description">
                    {option.description}
                  </span>
                )}
              </span>
            </span>
          </label>
        ))}
      </div>
      {/* The region is there before the error is, so that the error is announced when it
          appears. Empty, it takes no room. */}
      <div aria-live="polite">
        {invalid && (
          <span id={errorId} className="acme-radio-group__error">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}

/** The ids that are there, as `aria-describedby` takes them, or nothing when none is. */
const ids = (...all: (string | undefined)[]) => all.filter(Boolean).join(" ") || undefined;
