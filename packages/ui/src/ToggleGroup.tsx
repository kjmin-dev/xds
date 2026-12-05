import {
  classes,
  isControlled,
  rootAttributes,
  TOGGLE_GROUP_PARTS as PARTS,
  type ToggleGroupBaseProps,
  toggleGroupMachineProps,
  toggleGroupValues,
} from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import * as toggleGroup from "@zag-js/toggle-group";
import { useId, useRef } from "react";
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
  const id = useId();
  const service = useMachine(toggleGroup.machine, {
    id,
    ...toggleGroupMachineProps({ multiple, disabled }, active),
    onValueChange: (details) => {
      setValues(toggleGroupValues(options, details.value as Value[], multiple));
    },
  });
  const api = toggleGroup.connect(service, normalizeProps);
  const iconSize = size === "sm" ? "sm" : "md";

  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        "aria-label": label,
        className: classes("acme-toggle-group", className),
        style,
      })}
      data-size={size}
      ref={rootRef}
    >
      {options.map((option) => {
        const iconOnly = Boolean(option.iconOnly && option.icon);
        return (
          <button
            key={option.value}
            {...api.getItemProps({ value: option.value, disabled: option.disabled })}
            type="button"
            aria-label={iconOnly ? option.label : undefined}
            data-icon-only={iconOnly ? "" : undefined}
            className={PARTS.item}
          >
            {option.icon && <Icon name={option.icon} size={iconSize} className={PARTS.icon} />}
            {!iconOnly && <span className={PARTS.label}>{option.label}</span>}
          </button>
        );
      })}
      {name !== undefined &&
        active.map((value) => <input key={value} type="hidden" name={name} value={value} />)}
    </div>
  );
}
