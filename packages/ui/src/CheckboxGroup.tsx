import {
  checkboxGroupDescription,
  checkboxGroupValues,
  classes,
  isControlled,
  rootAttributes,
  type CheckboxGroupBaseProps,
} from "@acme/ui-core";
import { useEffect, useId, useRef } from "react";
import { useControllable, useFormReset } from "./controllable.ts";
import type { RootProps } from "./root.ts";
export type { CheckboxOption } from "@acme/ui-core";
export type CheckboxGroupProps<Value extends string = string> = CheckboxGroupBaseProps<Value> &
  RootProps & {
    onValuesChange?: (values: Value[]) => void;
  };

export function CheckboxGroup<Value extends string = string>(props: CheckboxGroupProps<Value>) {
  const { label, options, description, error, disabled, name, className, style } = props;
  const controlled = isControlled(props, "values");
  const [values, set, reset] = useControllable<readonly Value[]>(
    controlled,
    props.values ?? [],
    props.defaultValues ?? [],
    (next) => props.onValuesChange?.([...next]),
  );
  const root = useRef<HTMLFieldSetElement>(null);
  useFormReset(root, controlled, reset);
  useEffect(() => {
    if (!controlled) return;
    // Native form reset must not replace a controlled owner's current selection.
    for (const input of root.current?.querySelectorAll("input") ?? [])
      input.defaultChecked = input.checked;
  }, [controlled, values, options]);
  const id = useId();
  const help = error ?? description;
  return (
    <fieldset
      {...rootAttributes(props)}
      ref={root}
      disabled={disabled}
      aria-describedby={help ? `${id}-help` : undefined}
      className={classes("acme-checkbox-group", className)}
      style={style}
    >
      <legend className="acme-checkbox-group__label">{label}</legend>
      <div className="acme-checkbox-group__options">
        {options.map((option, index) => (
          <label key={option.value} className="acme-checkbox-group__option">
            <input
              type="checkbox"
              className="acme-checkbox-group__input"
              name={name}
              value={option.value}
              checked={values.includes(option.value)}
              disabled={disabled || option.disabled}
              aria-labelledby={`${id}-${index}`}
              aria-describedby={checkboxGroupDescription(id, index, option.description, help)}
              aria-invalid={error !== undefined || undefined}
              onChange={(event) =>
                set(checkboxGroupValues(options, values, option.value, event.target.checked))
              }
            />
            <span className="acme-checkbox-group__box" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none">
                <path
                  d="m3.5 8.5 3 3 6-7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>
              <span id={`${id}-${index}`}>{option.label}</span>
              {option.description && (
                <span
                  id={`${id}-${index}-description`}
                  className="acme-checkbox-group__description"
                >
                  {option.description}
                </span>
              )}
            </span>
          </label>
        ))}
      </div>
      <div aria-live="polite">
        {help && (
          <span
            id={`${id}-help`}
            className={
              error !== undefined
                ? "acme-checkbox-group__error"
                : "acme-checkbox-group__description"
            }
          >
            {help}
          </span>
        )}
      </div>
    </fieldset>
  );
}
