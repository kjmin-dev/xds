import {
  classes,
  isControlled,
  moveRovingFocus,
  rootAttributes,
  TOGGLE_GROUP_PARTS as PARTS,
  type ToggleGroupBaseProps,
  toggleGroupNextValues,
  toggleGroupTabStop,
  toggleGroupValues,
} from "@acme/ui-core";
import { useRef, useState } from "react";
import { useControllable, useFormReset } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";

export type { ToggleGroupOption } from "@acme/ui-core";

export type ToggleGroupProps<Value extends string = string> = ToggleGroupBaseProps<Value> &
  RootProps & {
    onValuesChange?: (values: Value[]) => void;
  };

/**
 * A group of related toggle buttons with roving keyboard focus, for formatting toolbars and view
 * toggles. Supports single (deselectable) and multiple selection, optional icons, and per-item
 * disabled states.
 */
export function ToggleGroup<Value extends string = string>(props: ToggleGroupProps<Value>) {
  const defaults = useDefaults("ToggleGroup");
  const {
    label,
    options,
    values: given,
    defaultValues,
    multiple = false,
    size: givenSize,
    disabled = false,
    name,
    onValuesChange,
    className,
    style,
  } = props;
  const size = givenSize ?? defaults.size ?? "md";
  const controlled = isControlled(props, "values");
  const [current, setValues, reset] = useControllable<readonly Value[]>(
    controlled,
    given ?? [],
    defaultValues ?? [],
    (next) => onValuesChange?.([...next]),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  useFormReset(rootRef, controlled, reset);
  const active = toggleGroupValues(options, current, multiple);
  const [focused, setFocused] = useState<Value | undefined>(undefined);
  const tabStop = toggleGroupTabStop(options, active, focused, disabled);
  const iconSize = size === "sm" ? "sm" : "md";

  return (
    <div
      {...rootAttributes(props)}
      role="group"
      aria-label={label}
      className={classes("acme-toggle-group", className)}
      style={style}
      data-size={size}
      data-disabled={disabled ? "" : undefined}
      data-multiple={multiple ? "" : undefined}
      ref={rootRef}
    >
      {options.map((option) => {
        const itemDisabled = disabled || Boolean(option.disabled);
        const pressed = active.includes(option.value);
        const iconOnly = Boolean(option.iconOnly && option.icon);
        return (
          <button
            key={option.value}
            type="button"
            disabled={itemDisabled}
            aria-pressed={pressed}
            data-pressed={pressed ? "" : undefined}
            data-disabled={itemDisabled ? "" : undefined}
            tabIndex={itemDisabled ? -1 : option.value === tabStop ? 0 : -1}
            aria-label={iconOnly ? option.label : undefined}
            data-icon-only={iconOnly ? "" : undefined}
            className={PARTS.item}
            onFocus={() => {
              if (!itemDisabled) setFocused(option.value);
            }}
            onClick={() => {
              if (!itemDisabled)
                setValues(toggleGroupNextValues(options, active, option.value, multiple));
            }}
            onKeyDown={(event) => {
              if (
                !itemDisabled &&
                moveRovingFocus(rootRef.current, `.${PARTS.item}`, event.currentTarget, event)
              ) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          >
            {option.icon && <Icon icon={option.icon} size={iconSize} className={PARTS.icon} />}
            {!iconOnly && <span className={PARTS.label}>{option.label}</span>}
          </button>
        );
      })}
      {name !== undefined &&
        active.map((value) => (
          <input key={value} type="hidden" name={name} value={value} disabled={disabled} />
        ))}
    </div>
  );
}
