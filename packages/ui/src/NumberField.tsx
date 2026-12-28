import {
  classes,
  isControlled,
  numberFieldAria,
  numberFieldMachineProps,
  onNumberFieldFormReset,
  rootAttributes,
  syncNumberFieldInputs,
  type NumberFieldBaseProps,
} from "@acme/ui-core";
import * as numberInput from "@zag-js/number-input";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useRef } from "react";
import { useControllable } from "./controllable.ts";
import { useDirection } from "./direction.ts";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
export type NumberFieldProps = NumberFieldBaseProps &
  RootProps & {
    onChange?: (value: number | null) => void;
    onCommit?: (value: number | null) => void;
  };
export function NumberField(props: NumberFieldProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const resettingRef = useRef(false);
  const latestRef = useRef<{ value: number | null; formattedValue: string }>({
    value: null,
    formattedValue: "",
  });
  const controlled = isControlled(props, "value");
  const [value, set, reset] = useControllable<number | null>(
    controlled,
    props.value ?? null,
    props.defaultValue ?? null,
    props.onChange,
  );
  const labels = useLabels();
  const dir = useDirection(root);
  const service = useMachine(numberInput.machine, {
    ...numberFieldMachineProps(props, labels),
    dir,
    id,
    ids: { root: props.id },
    value,
    onValueChange: (details) => {
      if (!resettingRef.current) set(details.value);
    },
    onValueCommit: (details) => props.onCommit?.(details.value),
  });
  const api = numberInput.connect(service, normalizeProps);
  useEffect(() => {
    latestRef.current = { value: api.value, formattedValue: api.formattedValue };
  }, [api.value, api.formattedValue]);
  useEffect(
    () =>
      onNumberFieldFormReset(root.current, {
        controlled: () => controlled,
        onResetting: (next) => {
          resettingRef.current = next;
        },
        reset,
        sync: () =>
          syncNumberFieldInputs(
            root.current,
            latestRef.current.value,
            latestRef.current.formattedValue,
          ),
      }),
    [controlled, reset],
  );
  const help = props.error ?? props.description;
  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-number-field", props.className),
        style: props.style,
      })}
      ref={root}
    >
      <label {...api.getLabelProps()} className="acme-number-field__label">
        {props.label}
      </label>
      <div {...api.getControlProps()} className="acme-number-field__control">
        <button
          type="button"
          {...api.getDecrementTriggerProps()}
          className="acme-number-field__button"
        >
          <span aria-hidden="true">−</span>
        </button>
        <input
          {...api.getInputProps()}
          {...numberFieldAria(api.value, props)}
          aria-describedby={help ? `${id}-help` : undefined}
          className="acme-number-field__input"
        />
        <button
          type="button"
          {...api.getIncrementTriggerProps()}
          className="acme-number-field__button"
        >
          <span aria-hidden="true">+</span>
        </button>
      </div>
      <input {...api.getHiddenInputProps()} />
      <div aria-live="polite">
        {help && (
          <span
            id={`${id}-help`}
            className={
              props.error !== undefined
                ? "acme-number-field__error"
                : "acme-number-field__description"
            }
          >
            {help}
          </span>
        )}
      </div>
    </div>
  );
}
