import { chevronDown } from "@acme/tokens/icons";
import {
  classes,
  isControlled,
  NATIVE_SELECT_PARTS,
  type NativeSelectBaseProps,
  nativeSelectDefault,
  onFormReset,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import { useEffect, useEffectEvent, useId, useRef } from "react";
import { useControllable } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";

export type { NativeSelectOption, NativeSelectSize } from "@acme/ui-core";

export type NativeSelectProps = NativeSelectBaseProps &
  RootProps & {
    onChange?: (value: string) => void;
  };

/**
 * A labelled native `<select>`: the browser and the system draw its list. Without `value` it keeps
 * its own, from its placeholder or its first option.
 */
export function NativeSelect(props: NativeSelectProps) {
  const defaults = useDefaults("NativeSelect");
  const {
    label,
    options,
    placeholder,
    name,
    disabled = false,
    error,
    onChange,
    className,
    style,
  } = props;

  const size = props.size ?? defaults.size ?? "md";
  const selectId = useId();
  const errorId = `${selectId}-error`;
  const select = useRef<HTMLSelectElement>(null);
  const controlled = isControlled(props, "value");
  const initial = nativeSelectDefault(options, placeholder);
  const [value, setValue, reset] = useControllable(
    controlled,
    props.value ?? initial,
    initial,
    (next) => onChange?.(next),
  );
  // Its form puts a select back to the browser's own default, not to what is shown here.
  const restore = useEffectEvent(() => {
    reset();
    if (select.current) select.current.value = controlled ? value : initial;
  });
  useEffect(() => onFormReset(select.current, () => restore()), []);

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
          ref={select}
          id={selectId}
          className={NATIVE_SELECT_PARTS.select}
          value={value}
          name={name}
          disabled={disabled}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => setValue(event.target.value)}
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
