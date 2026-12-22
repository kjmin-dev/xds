import { chevronDown } from "@acme/tokens/icons";
import { classes, NATIVE_SELECT_PARTS, type NativeSelectBaseProps, rootPart } from "@acme/ui-core";
import { createSignal, createUniqueId, For, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { NativeSelectOption, NativeSelectSize } from "@acme/ui-core";

export type NativeSelectProps = NativeSelectBaseProps &
  RootProps & {
    onChange?: (value: string) => void;
  };

const ROOT = rootPart("NativeSelect");

export function NativeSelect(props: NativeSelectProps) {
  const defaults = useDefaults("NativeSelect");
  const selectId = createUniqueId();
  const errorId = `${selectId}-error`;
  const [internal, setInternal] = createSignal(
    props.placeholder ? "" : (props.options[0]?.value ?? ""),
  );
  const size = () => props.size ?? defaults().size ?? "md";
  const resolvedValue = () => (props.value !== undefined ? props.value : internal());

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
          id={selectId}
          class={NATIVE_SELECT_PARTS.select}
          value={resolvedValue()}
          disabled={props.disabled}
          aria-invalid={props.error ? "true" : undefined}
          aria-describedby={props.error ? errorId : undefined}
          onChange={(event) => {
            const next = event.currentTarget.value;
            if (props.value === undefined) setInternal(next);
            props.onChange?.(next);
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
