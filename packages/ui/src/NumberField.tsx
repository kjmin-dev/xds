import {
  classes,
  isControlled,
  rootAttributes,
  numberFieldAria,
  numberFieldMachineProps,
  type NumberFieldBaseProps,
} from "@acme/ui-core";
import * as numberInput from "@zag-js/number-input";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useId, useRef } from "react";
import { useControllable, useFormReset } from "./controllable.ts";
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
  const controlled = isControlled(props, "value");
  const [value, set, reset] = useControllable<number | null>(
    controlled,
    props.value ?? null,
    props.defaultValue ?? null,
    props.onChange,
  );
  useFormReset(root, controlled, reset);
  const labels = useLabels();
  const service = useMachine(numberInput.machine, {
    ...numberFieldMachineProps(props, labels),
    id,
    ids: { root: props.id },
    value,
    onValueChange: (details) => set(details.value),
    onValueCommit: (details) => props.onCommit?.(details.value),
  });
  const api = numberInput.connect(service, normalizeProps);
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
