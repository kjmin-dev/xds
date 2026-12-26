import {
  classes,
  isControlled,
  moveRovingFocus,
  TOGGLE_GROUP_PARTS as PARTS,
  type ToggleGroupBaseProps,
  toggleGroupNextValues,
  toggleGroupTabStop,
  toggleGroupValues,
} from "@acme/ui-core";
import { createMemo, createSignal, For, Show } from "solid-js";
import { createControllable, resetWithForm } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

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
  const disabled = () => props.disabled ?? false;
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
  const [focused, setFocused] = createSignal<Value | undefined>(undefined);
  const tabStop = createMemo(() =>
    toggleGroupTabStop(props.options, active(), focused(), disabled()),
  );
  const iconSize = () => (size() === "sm" ? "sm" : "md");

  return (
    <div
      {...rootAttributes(props)}
      role="group"
      aria-label={props.label}
      class={classes("acme-toggle-group", props.class)}
      style={props.style}
      data-size={size()}
      data-disabled={disabled() ? "" : undefined}
      data-multiple={multiple() ? "" : undefined}
      ref={(element) => {
        rootElement = element;
      }}
    >
      <For each={props.options}>
        {(option) => {
          const itemDisabled = () => disabled() || Boolean(option.disabled);
          const pressed = () => active().includes(option.value);
          const iconOnly = () => Boolean(option.iconOnly && option.icon);
          return (
            <button
              type="button"
              disabled={itemDisabled()}
              aria-pressed={pressed() ? "true" : "false"}
              data-pressed={pressed() ? "" : undefined}
              data-disabled={itemDisabled() ? "" : undefined}
              tabindex={itemDisabled() ? -1 : option.value === tabStop() ? 0 : -1}
              aria-label={iconOnly() ? option.label : undefined}
              data-icon-only={iconOnly() ? "" : undefined}
              class={PARTS.item}
              onFocus={() => {
                if (!itemDisabled()) setFocused(() => option.value);
              }}
              onClick={() => {
                if (!itemDisabled()) {
                  state.set(
                    toggleGroupNextValues(props.options, active(), option.value, multiple()),
                  );
                }
              }}
              onKeyDown={(event) => {
                if (
                  !itemDisabled() &&
                  moveRovingFocus(rootElement, `.${PARTS.item}`, event.currentTarget, event)
                ) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }}
            >
              <Show when={option.icon}>
                {(icon) => <Icon icon={icon()} size={iconSize()} class={PARTS.icon} />}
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
          {(value) => <input type="hidden" name={props.name} value={value} disabled={disabled()} />}
        </For>
      </Show>
    </div>
  );
}
