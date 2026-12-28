import { chevronDown } from "@acme/tokens/icons";
import {
  classes,
  isControlled,
  NATIVE_SELECT_PARTS,
  type NativeSelectBaseProps,
  nativeSelectDefault,
  onFormReset,
  rootPart,
} from "@acme/ui-core";
import { createEffect, createSignal, createUniqueId, For, Show, untrack } from "solid-js";
import { createControllable } from "./controllable.ts";
import { keepValue } from "./controlled.ts";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { NativeSelectOption, NativeSelectSize } from "@acme/ui-core";

export type NativeSelectProps = NativeSelectBaseProps &
  RootProps & {
    onChange?: (value: string) => void;
  };

const ROOT = rootPart("NativeSelect");

/**
 * A labelled native `<select>`: the browser and the system draw its list. Without `value` it keeps
 * its own, from its placeholder or its first option.
 */
export function NativeSelect(props: NativeSelectProps) {
  const defaults = useDefaults("NativeSelect");
  const selectId = createUniqueId();
  const errorId = `${selectId}-error`;
  const [select, setSelect] = createSignal<HTMLSelectElement>();
  const initial = () => nativeSelectDefault(props.options, props.placeholder);
  const value = createControllable({
    controlled: () => isControlled(props, "value"),
    value: () => props.value ?? initial(),
    defaultValue: initial,
    onChange: (next) => props.onChange?.(next),
  });
  // Its form puts a select back to the browser's own default, not to what is shown here.
  createEffect(select, (element) =>
    onFormReset(element, () => {
      value.reset();
      if (element) keepValue(element, () => untrack(value.value));
    }),
  );
  const size = () => props.size ?? defaults().size ?? "md";

  return (
    <div
      {...rootAttributes(props)}
      class={classes(ROOT, props.class)}
      style={props.style}
      data-size={size()}
      data-invalid={props.error ? "true" : undefined}
    >
      <label for={selectId} class={NATIVE_SELECT_PARTS.label}>
        {props.label}
      </label>
      <div class={NATIVE_SELECT_PARTS.control}>
        <select
          ref={setSelect}
          id={selectId}
          class={NATIVE_SELECT_PARTS.select}
          value={value.value()}
          name={props.name}
          disabled={props.disabled}
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={props.error ? errorId : undefined}
          onChange={(event) => {
            value.set(event.currentTarget.value);
            keepValue(event.currentTarget, value.value);
          }}
        >
          <Show when={props.placeholder}>
            {(ph) => (
              <option value="" disabled>
                {ph()}
              </option>
            )}
          </Show>
          <For each={props.options}>
            {(opt) => (
              <option value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            )}
          </For>
        </select>
        <span class={NATIVE_SELECT_PARTS.chevron} aria-hidden="true">
          <Icon icon={chevronDown} size="sm" />
        </span>
      </div>
      <Show when={props.error}>
        {(err) => (
          <p id={errorId} role="alert" class={NATIVE_SELECT_PARTS.error}>
            {err()}
          </p>
        )}
      </Show>
    </div>
  );
}
