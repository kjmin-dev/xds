import {
  classes,
  isControlled,
  TOGGLE_GROUP_PARTS as PARTS,
  type ToggleGroupBaseProps,
  toggleGroupMachineProps,
  toggleGroupValues,
} from "@acme/ui-core";
import { normalizeProps, useMachine } from "@zag-js/solid";
import * as toggleGroup from "@zag-js/toggle-group";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { createControllable, resetWithForm } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes, withStyle } from "./root.ts";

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
  const size = () => props.size ?? defaults().size ?? "md";
  const multiple = () => props.multiple ?? false;
  const controlled = () => isControlled(props, "values");
  const state = createControllable<readonly Value[]>({
    controlled,
    value: () => props.values ?? [],
    defaultValue: () => props.defaultValues ?? [],
    onChange: (next) => props.onValuesChange?.([...next]),
  });
  let rootElement: HTMLDivElement | undefined;
  resetWithForm(() => rootElement, controlled, state.reset);
  const active = createMemo(() => toggleGroupValues(props.options, state.value(), multiple()));
  const id = createUniqueId();
  const service = useMachine(toggleGroup.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    ...toggleGroupMachineProps({ multiple: multiple(), disabled: props.disabled }, active()),
    onValueChange: (details: toggleGroup.ValueChangeDetails) => {
      state.set(toggleGroupValues(props.options, details.value as Value[], multiple()));
    },
  }));
  const api = createMemo(() => toggleGroup.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const iconSize = () => (size() === "sm" ? "sm" : "md");

  return (
    <div
      {...root}
      aria-label={props.label}
      class={classes("acme-toggle-group", props.class)}
      data-size={size()}
      ref={(element) => {
        rootElement = element;
      }}
    >
      <For each={props.options}>
        {(option) => {
          const iconOnly = () => Boolean(option.iconOnly && option.icon);
          return (
            <button
              {...api().getItemProps({ value: option.value, disabled: option.disabled })}
              aria-label={iconOnly() ? option.label : undefined}
              data-icon-only={iconOnly() ? "" : undefined}
              class={PARTS.item}
            >
              <Show when={option.icon}>
                {(icon) => <Icon name={icon()} size={iconSize()} class={PARTS.icon} />}
              </Show>
              <Show when={!iconOnly()}>
                <span class={PARTS.label}>{option.label}</span>
              </Show>
            </button>
          );
        }}
      </For>
      <Show when={props.name !== undefined}>
        <For each={active()}>
          {(value) => <input type="hidden" name={props.name} value={value} />}
        </For>
      </Show>
    </div>
  );
}
