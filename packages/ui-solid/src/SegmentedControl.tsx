import {
  classes,
  isControlled,
  rootPart,
  type SegmentedControlBaseProps,
  segmentedControlClass,
  segmentedControlOptionClass,
  segmentedControlSegmentClass,
} from "@acme/ui-core";
import { createUniqueId, For } from "solid-js";
import { createControllable } from "./controllable.ts";
import { keepChecked } from "./controlled.ts";
import { type RootProps, rootAttributes } from "./root.ts";

export type SegmentedControlProps<Value extends string> = SegmentedControlBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
  };

const ROOT = rootPart("SegmentedControl");

/**
 * A choice between a few views or modes, all visible at once. The selected segment is outlined
 * as well as filled, so the choice does not depend on telling two greys apart.
 *
 * It is a group of native radio buttons, so the arrow keys move between segments. Without
 * `value` it keeps its own choice, from `defaultValue`, or the first segment.
 */
export function SegmentedControl<Value extends string>(props: SegmentedControlProps<Value>) {
  const name = createUniqueId();
  let group!: HTMLDivElement;
  const value = createControllable<Value | undefined>({
    controlled: () => isControlled(props, "value"),
    value: () => props.value,
    defaultValue: () => props.defaultValue ?? props.options[0]?.value,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  return (
    <div
      {...rootAttributes(props)}
      ref={(element) => (group = element)}
      aria-label={props["aria-label"]}
      aria-orientation="horizontal"
      role="radiogroup"
      class={classes(ROOT, segmentedControlClass(props.fullWidth), props.class)}
      style={props.style}
    >
      <For each={props.options}>
        {(option) => (
          <label class={segmentedControlOptionClass(props.fullWidth)}>
            <input
              type="radio"
              name={name}
              // The name only groups them. Outside every form, none submits it.
              form=""
              value={option.value}
              class="peer sr-only"
              checked={option.value === value.value()}
              defaultChecked={option.value === value.value()}
              onChange={() => {
                value.set(option.value);
                // The browser moved the dot already; where the parent kept the old value, it
                // goes back, on every radio of the group.
                for (const input of group.querySelectorAll("input")) {
                  keepChecked(input, () => input.value === value.value());
                }
              }}
            />
            <span class={segmentedControlSegmentClass}>{option.label}</span>
          </label>
        )}
      </For>
    </div>
  );
}
