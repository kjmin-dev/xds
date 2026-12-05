import {
  checkboxGroupDescription,
  checkboxGroupValues,
  classes,
  isControlled,
  type CheckboxGroupBaseProps,
} from "@acme/ui-core";
import { createUniqueId, For, Show } from "solid-js";
import { createControllable, resetWithForm } from "./controllable.ts";
import { keepChecked } from "./controlled.ts";
import { type RootProps, rootAttributes } from "./root.ts";
export type { CheckboxOption } from "@acme/ui-core";
export type CheckboxGroupProps<Value extends string = string> = CheckboxGroupBaseProps<Value> &
  RootProps & { onValuesChange?: (values: Value[]) => void };
export function CheckboxGroup<Value extends string = string>(props: CheckboxGroupProps<Value>) {
  const controlled = () => isControlled(props, "values");
  const state = createControllable<readonly Value[]>({
    controlled,
    value: () => props.values ?? [],
    defaultValue: () => props.defaultValues ?? [],
    onChange: (next) => props.onValuesChange?.([...next]),
  });
  let root: HTMLFieldSetElement | undefined;
  resetWithForm(() => root, controlled, state.reset);
  const id = createUniqueId();
  const help = () => props.error ?? props.description;
  return (
    <fieldset
      {...rootAttributes(props)}
      ref={(element) => {
        root = element;
      }}
      disabled={props.disabled}
      aria-describedby={help() ? `${id}-help` : undefined}
      class={classes("acme-checkbox-group", props.class)}
      style={props.style}
    >
      <legend class="acme-checkbox-group__label">{props.label}</legend>
      <div class="acme-checkbox-group__options">
        <For each={props.options}>
          {(option, index) => (
            <label class="acme-checkbox-group__option">
              <input
                type="checkbox"
                class="acme-checkbox-group__input"
                name={props.name}
                value={option.value}
                checked={state.value().includes(option.value)}
                defaultChecked={(controlled()
                  ? state.value()
                  : (props.defaultValues ?? [])
                ).includes(option.value)}
                disabled={props.disabled || option.disabled}
                aria-labelledby={`${id}-${index()}`}
                aria-describedby={checkboxGroupDescription(id, index(), option.description, help())}
                aria-invalid={props.error !== undefined ? "true" : undefined}
                onChange={(event) => {
                  state.set(
                    checkboxGroupValues(
                      props.options,
                      state.value(),
                      option.value,
                      event.currentTarget.checked,
                    ),
                  );
                  keepChecked(event.currentTarget, () => state.value().includes(option.value));
                }}
              />
              <span class="acme-checkbox-group__box" aria-hidden="true">
                <svg viewBox="0 0 16 16" fill="none">
                  <path
                    d="m3.5 8.5 3 3 6-7"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </span>
              <span>
                <span id={`${id}-${index()}`}>{option.label}</span>
                <Show when={option.description}>
                  <span
                    id={`${id}-${index()}-description`}
                    class="acme-checkbox-group__description"
                  >
                    {option.description}
                  </span>
                </Show>
              </span>
            </label>
          )}
        </For>
      </div>
      <div aria-live="polite">
        <Show when={help()}>
          <span
            id={`${id}-help`}
            class={
              props.error !== undefined
                ? "acme-checkbox-group__error"
                : "acme-checkbox-group__description"
            }
          >
            {help()}
          </span>
        </Show>
      </div>
    </fieldset>
  );
}
