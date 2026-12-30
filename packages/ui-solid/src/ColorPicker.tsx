import {
  classes,
  type ColorPickerBaseProps,
  colorPickerEdits,
  colorPickerOptions,
  pickerHex,
  pickerSwatches,
} from "@acme/ui-core";
import * as picker from "@zag-js/color-picker";
import { normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, createSignal, For, Show } from "solid-js";
import { createDirection } from "./direction.ts";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
export type ColorPickerProps = ColorPickerBaseProps &
  RootProps & { onChange?: (value: string) => void; onCommit?: (value: string) => void };
export function ColorPicker(props: ColorPickerProps) {
  const labels = useLabels();
  const id = createUniqueId();
  const [draft, setDraft] = createSignal<picker.Color>();
  const [field, setField] = createSignal<HTMLInputElement>();
  const edits = colorPickerEdits();
  const { direction, directionRef } = createDirection();
  const service = useMachine(picker.machine, () => ({
    id,
    ...colorPickerOptions(props, draft()),
    dir: direction(),
    ...edits.events({
      change: (value, hex) => {
        setDraft(value);
        props.onChange?.(hex);
      },
      commit: (hex) => props.onCommit?.(hex),
    }),
  }));
  const api = createMemo(() => picker.connect(service, normalizeProps));
  const hex = createMemo(() => pickerHex(api().value));
  // `draft` changes with each color the picker asks for, taken or not.
  createEffect(
    () => [hex(), draft()] as const,
    ([value]) => edits.show(value),
  );
  createEffect(field, (input) =>
    input ? edits.field(input, (value) => api().setValue(value)) : undefined,
  );
  return (
    <div
      {...api().getRootProps()}
      ref={directionRef}
      {...rootAttributes(props)}
      class={classes("acme-color-picker", props.class)}
      style={props.style}
    >
      <label {...api().getLabelProps()}>{props.label}</label>
      <div {...api().getControlProps()}>
        <button
          {...api().getTriggerProps()}
          type="button"
          class="acme-color-picker__trigger"
          aria-label={undefined}
          aria-labelledby={`${id}-value ${api().getLabelProps().id}`}
          aria-describedby={props.error || props.description ? `${id}-note` : undefined}
        >
          <span class="acme-color-picker__sample" style={{ background: hex() }} />
          <span id={`${id}-value`}>{hex()}</span>
        </button>
      </div>
      <Show when={props.description || props.error}>
        <span
          id={`${id}-note`}
          data-invalid={props.error ? "" : undefined}
          class="acme-color-picker__note"
        >
          {props.error ?? props.description}
        </span>
      </Show>
      <input {...api().getHiddenInputProps()} tabindex={-1} aria-hidden="true" />
      <input type="hidden" name={props.name} value={hex()} disabled={props.disabled} />
      <Show when={api().open}>
        <Portal>
          <div {...api().getPositionerProps()} class="acme-color-picker__positioner">
            <div
              {...api().getContentProps()}
              aria-label={props.label}
              class="acme-color-picker__surface"
            >
              <div {...api().getAreaProps()} class="acme-color-picker__area">
                <div {...api().getAreaBackgroundProps()} class="acme-color-picker__gradient" />
                <div
                  {...api().getAreaThumbProps()}
                  aria-label={labels().colorArea}
                  aria-roledescription={undefined}
                  aria-valuetext={hex()}
                  class="acme-color-picker__thumb"
                />
              </div>
              <div
                {...api().getChannelSliderProps({ channel: "hue" })}
                class="acme-color-picker__hue"
              >
                <div
                  {...api().getChannelSliderTrackProps({ channel: "hue" })}
                  class="acme-color-picker__track"
                />
                <div
                  {...api().getChannelSliderThumbProps({ channel: "hue" })}
                  aria-label={labels().hue}
                  // Zag adds the color's name, in English.
                  aria-valuetext={api().getChannelValueText("hue")}
                  class="acme-color-picker__thumb"
                />
              </div>
              <div {...api().getSwatchGroupProps()} class="acme-color-picker__swatches">
                <For each={pickerSwatches(props.swatches)}>
                  {(value) => (
                    <button
                      {...api().getSwatchTriggerProps({ value })}
                      type="button"
                      aria-label={value}
                      class="acme-color-picker__swatch"
                    />
                  )}
                </For>
              </div>
              <label class="acme-color-picker__field">
                {labels().hexColor}
                <input
                  ref={setField}
                  aria-label={labels().hexColor}
                  aria-invalid={props.error ? "true" : undefined}
                  type="text"
                  spellcheck={false}
                  autocomplete="off"
                />
              </label>
            </div>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
