import {
  classes,
  isControlled,
  rootAttributes,
  rootPart,
  type SegmentedControlBaseProps,
  segmentedControlClass,
  segmentedControlOptionClass,
  segmentedControlSegmentClass,
} from "@acme/ui-core";
import { useId } from "react";
import { useControllable } from "./controllable.ts";
import type { RootProps } from "./root.ts";

export type SegmentedControlProps<Value extends string> = SegmentedControlBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
  };

/**
 * A choice between a few views or modes, all visible at once. The selected segment is outlined
 * as well as filled, so the choice does not depend on telling two greys apart.
 *
 * It is a group of native radio buttons, so the arrow keys move between segments. Without
 * `value` it keeps its own choice, from `defaultValue`, or the first segment.
 */
export function SegmentedControl<Value extends string>(props: SegmentedControlProps<Value>) {
  const {
    options,
    value: given,
    onChange,
    fullWidth = false,
    className,
    style,
    "aria-label": ariaLabel,
  } = props;
  const defaultValue = props.defaultValue ?? options[0]?.value;
  const [value, setValue] = useControllable<Value | undefined>(
    isControlled(props, "value"),
    given,
    defaultValue,
    // A change always chooses an option.
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const name = useId();
  return (
    <div
      {...rootAttributes(props)}
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      role="radiogroup"
      className={classes(rootPart("SegmentedControl"), segmentedControlClass(fullWidth), className)}
      style={style}
    >
      {options.map((option) => (
        <label key={option.value} className={segmentedControlOptionClass(fullWidth)}>
          <input
            type="radio"
            name={name}
            // The name only groups them. Outside every form, none submits it.
            form=""
            value={option.value}
            className="peer sr-only"
            checked={option.value === value}
            onChange={() => setValue(option.value)}
          />
          <span className={segmentedControlSegmentClass}>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
