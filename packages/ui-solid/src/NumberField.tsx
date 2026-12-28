import {
  classes,
  isControlled,
  numberFieldAria,
  numberFieldMachineProps,
  onNumberFieldFormReset,
  syncNumberFieldInputs,
  type NumberFieldBaseProps,
} from "@acme/ui-core";
import * as numberInput from "@zag-js/number-input";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, Show, untrack } from "solid-js";
import { createControllable } from "./controllable.ts";
import { createDirection } from "./direction.ts";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withStyle } from "./zag-style.ts";
export type NumberFieldProps = NumberFieldBaseProps &
  RootProps & {
    onChange?: (value: number | null) => void;
    onCommit?: (value: number | null) => void;
  };
export function NumberField(props: NumberFieldProps) {
  const id = createUniqueId();
  const controlled = () => isControlled(props, "value");
  const state = createControllable<number | null>({
    controlled,
    value: () => props.value ?? null,
    defaultValue: () => props.defaultValue ?? null,
    onChange: (next) => props.onChange?.(next),
  });
  let rootElement: HTMLDivElement | undefined;
  let resetting = false;
  const labels = useLabels();
  const { direction, directionRef } = createDirection();
  const service = useMachine(numberInput.machine, () => ({
    ...numberFieldMachineProps(props, labels()),
    dir: direction(),
    id,
    ids: { root: props.id },
    value: state.value(),
    onValueChange: (details) => {
      if (!resetting) state.set(details.value);
    },
    onValueCommit: (details) => props.onCommit?.(details.value),
  }));
  const api = createMemo(() => numberInput.connect(service, normalizeProps));
  createEffect(controlled, () =>
    onNumberFieldFormReset(rootElement, {
      controlled: () => untrack(controlled),
      onResetting: (next) => {
        resetting = next;
      },
      reset: state.reset,
      sync: () => {
        const current = untrack(api);
        syncNumberFieldInputs(rootElement, current.value, current.formattedValue);
      },
    }),
  );
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const help = () => props.error ?? props.description;
  return (
    <div
      {...root}
      class={classes("acme-number-field", props.class)}
      ref={(element) => {
        rootElement = element;
        directionRef(element);
      }}
    >
      <label {...api().getLabelProps()} class="acme-number-field__label">
        {props.label}
      </label>
      <div {...api().getControlProps()} class="acme-number-field__control">
        <button
          type="button"
          {...api().getDecrementTriggerProps()}
          class="acme-number-field__button"
        >
          <span aria-hidden="true">−</span>
        </button>
        <input
          {...api().getInputProps()}
          {...numberFieldAria(api().value, props)}
          aria-describedby={help() ? `${id}-help` : undefined}
          class="acme-number-field__input"
        />
        <button
          type="button"
          {...api().getIncrementTriggerProps()}
          class="acme-number-field__button"
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
      <input {...api().getHiddenInputProps()} />
      <div aria-live="polite">
        <Show when={help()}>
          <span
            id={`${id}-help`}
            class={
              props.error !== undefined
                ? "acme-number-field__error"
                : "acme-number-field__description"
            }
          >
            {help()}
          </span>
        </Show>
      </div>
    </div>
  );
}
