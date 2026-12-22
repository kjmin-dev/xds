import { chevronDown } from "@acme/tokens/icons";
import {
  classes,
  NATIVE_SELECT_PARTS,
  type NativeSelectBaseProps,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useId, useState } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";

export type { NativeSelectOption, NativeSelectSize } from "@acme/ui-core";

export type NativeSelectProps = NativeSelectBaseProps &
  RootProps & {
    onChange?: (value: string) => void;
  };

/** Lightweight platform-native single-option picker wrapping HTML `<select>`. */
export function NativeSelect(props: NativeSelectProps) {
  const defaults = useDefaults("NativeSelect");
  const {
    label,
    options,
    value,
    placeholder,
    disabled = false,
    error,
    onChange,
    className,
    style,
  } = props;

  const size = props.size ?? defaults.size ?? "md";
  const selectId = useId();
  const errorId = `${selectId}-error`;
  const [internal, setInternal] = useState(placeholder ? "" : (options[0]?.value ?? ""));
  const resolvedValue = value !== undefined ? value : internal;

  return (
    <div
      {...rootAttributes(props)}
      className={classes(rootPart("NativeSelect"), className)}
      style={style}
      data-size={size}
      data-invalid={error ? "true" : undefined}
    >
      <label htmlFor={selectId} className={NATIVE_SELECT_PARTS.label}>
        {label}
      </label>
      <div className={NATIVE_SELECT_PARTS.control}>
        <select
          id={selectId}
          className={NATIVE_SELECT_PARTS.select}
          value={resolvedValue}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            const next = event.target.value;
            if (value === undefined) setInternal(next);
            onChange?.(next);
          }}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <span className={NATIVE_SELECT_PARTS.chevron} aria-hidden="true">
          <Icon icon={chevronDown} size="sm" />
        </span>
      </div>
      {error && (
        <p id={errorId} role="alert" className={NATIVE_SELECT_PARTS.error}>
          {error}
        </p>
      )}
    </div>
  );
}
