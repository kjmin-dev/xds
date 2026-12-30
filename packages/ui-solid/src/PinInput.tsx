import {
  classes,
  isControlled,
  onPinInputFormReset,
  pinInputKeyDown,
  pinInputMachineProps,
  pinSlots,
  restoreInvalidPinCharacter,
  type PinInputBaseProps,
  pinPlaceholder,
} from "@acme/ui-core";
import * as pinInput from "@zag-js/pin-input";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from "solid-js";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withStyle } from "./zag-style.ts";
export type PinInputProps = PinInputBaseProps &
  RootProps & { onChange?: (value: string) => void; onComplete?: (value: string) => void };
export function PinInput(props: PinInputProps) {
  const length = () => props.length ?? 6;
  const [draft, setDraft] = createSignal(pinSlots(props.defaultValue ?? "", length()));
  let controlledSlots: readonly string[] = [];
  const controlled = () => isControlled(props, "value");
  const value = () => (controlled() ? (props.value ?? "") : draft().join(""));
  const slots = () => pinSlots(value(), length(), controlled() ? controlledSlots : draft());
  let rootElement: HTMLDivElement | undefined;
  createEffect(controlled, () =>
    onPinInputFormReset(rootElement, {
      controlled: () => untrack(controlled),
      slots: () => untrack(slots),
      reset: () => {
        const initial = pinSlots(
          untrack(() => props.defaultValue ?? ""),
          untrack(length),
        );
        setDraft(initial);
        return initial;
      },
    }),
  );
  const id = createUniqueId();
  const labels = useLabels();
  const service = useMachine(pinInput.machine, () => ({
    ...pinInputMachineProps(props, labels()),
    id,
    ids: { root: props.id },
    value: slots(),
    onValueChange: (details) => {
      // `onPinInputFormReset` sees to a reset.
      if (details.reason === "form-reset") return;
      if (untrack(controlled)) {
        controlledSlots = details.value;
      } else {
        setDraft(details.value);
      }
      props.onChange?.(details.valueAsString);
      if (details.value.length === length() && details.value.every(Boolean))
        props.onComplete?.(details.valueAsString);
    },
  }));
  const api = createMemo(() => pinInput.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const help = () => props.error ?? props.description;
  return (
    <div
      {...root}
      class={classes("acme-pin-input", props.class)}
      ref={(element) => {
        rootElement = element;
      }}
    >
      <label {...api().getLabelProps()} class="acme-pin-input__label">
        {props.label}
      </label>
      <div {...api().getControlProps()} class="acme-pin-input__control">
        <For each={api().items}>
          {(index) => (
            <input
              {...mergeProps(() => api().getInputProps({ index }), {
                onInput: (event: InputEvent) =>
                  restoreInvalidPinCharacter(event, index, api().value, props.type),
                onKeyDown: (event: KeyboardEvent) =>
                  pinInputKeyDown(event, index, api().value, api().setValue),
              })}
              placeholder={pinPlaceholder(api().getInputState({ index }))}
              aria-describedby={help() ? `${id}-help` : undefined}
              class="acme-pin-input__input"
            />
          )}
        </For>
      </div>
      <input {...api().getHiddenInputProps()} />
      <div aria-live="polite">
        <Show when={help()}>
          <span
            id={`${id}-help`}
            class={
              props.error !== undefined ? "acme-pin-input__error" : "acme-pin-input__description"
            }
          >
            {help()}
          </span>
        </Show>
      </div>
    </div>
  );
}
