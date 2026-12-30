import {
  classes,
  hasPinHole,
  isControlled,
  onPinInputFormReset,
  pinInputKeyDown,
  pinInputMachineProps,
  pinPlaceholder,
  pinSlots,
  restoreInvalidPinCharacter,
  rootAttributes,
  type PinInputBaseProps,
} from "@acme/ui-core";
import * as pinInput from "@zag-js/pin-input";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useRef, useState } from "react";
import { useLabels } from "./Labels.tsx";
import type { RootProps } from "./root.ts";
export type PinInputProps = PinInputBaseProps &
  RootProps & { onChange?: (value: string) => void; onComplete?: (value: string) => void };
export function PinInput(props: PinInputProps) {
  const length = props.length ?? 6;
  const [draft, setDraft] = useState(() => pinSlots(props.defaultValue ?? "", length));
  const [controlledSlots, setControlledSlots] = useState<readonly string[]>([]);
  const controlled = isControlled(props, "value");
  const value = controlled ? (props.value ?? "") : draft.join("");
  const slots = pinSlots(value, length, controlled ? controlledSlots : draft);
  const root = useRef<HTMLDivElement>(null);
  const slotsRef = useRef<readonly string[]>([]);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  useEffect(
    () =>
      onPinInputFormReset(root.current, {
        controlled: () => controlled,
        slots: () => slotsRef.current,
        reset: () => {
          const initial = pinSlots(props.defaultValue ?? "", length);
          setDraft(initial);
          return initial;
        },
      }),
    [controlled, props.defaultValue, length],
  );
  const id = useId();
  const labels = useLabels();
  const service = useMachine(pinInput.machine, {
    ...pinInputMachineProps(props, labels),
    id,
    ids: { root: props.id },
    value: slots,
    onValueChange: (details) => {
      // `onPinInputFormReset` sees to a reset.
      if (details.reason === "form-reset") return;
      if (controlled) {
        if (hasPinHole(details.value)) setControlledSlots(details.value);
      } else {
        setDraft(details.value);
      }
      props.onChange?.(details.valueAsString);
      if (details.value.length === length && details.value.every(Boolean))
        props.onComplete?.(details.valueAsString);
    },
  });
  const api = pinInput.connect(service, normalizeProps);
  const help = props.error ?? props.description;
  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-pin-input", props.className),
        style: props.style,
      })}
      ref={root}
    >
      <label {...api.getLabelProps()} className="acme-pin-input__label">
        {props.label}
      </label>
      <div {...api.getControlProps()} className="acme-pin-input__control">
        {api.items.map((index) => (
          <input
            key={index}
            {...mergeProps(api.getInputProps({ index }), {
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                restoreInvalidPinCharacter(event, index, api.value, props.type),
              onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) =>
                pinInputKeyDown(event, index, api.value, api.setValue),
            })}
            placeholder={pinPlaceholder(api.getInputState({ index }))}
            aria-describedby={help ? `${id}-help` : undefined}
            className="acme-pin-input__input"
          />
        ))}
      </div>
      <input {...api.getHiddenInputProps()} />
      <div aria-live="polite">
        {help && (
          <span
            id={`${id}-help`}
            className={
              props.error !== undefined ? "acme-pin-input__error" : "acme-pin-input__description"
            }
          >
            {help}
          </span>
        )}
      </div>
    </div>
  );
}
