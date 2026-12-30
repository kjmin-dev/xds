import {
  classes,
  type ColorPickerBaseProps,
  colorPickerEdits,
  colorPickerOptions,
  pickerHex,
  pickerSwatches,
  rootAttributes,
} from "@acme/ui-core";
import * as picker from "@zag-js/color-picker";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useEffect, useId, useRef, useState } from "react";
import { useDirection } from "./direction.ts";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps } from "./root.ts";
export type ColorPickerProps = ColorPickerBaseProps &
  RootProps & { onChange?: (value: string) => void; onCommit?: (value: string) => void };
export function ColorPicker(props: ColorPickerProps) {
  const labels = useLabels();
  const id = useId();
  const [draft, setDraft] = useState<picker.Color>();
  const [edits] = useState(colorPickerEdits);
  const rootRef = useRef<HTMLDivElement>(null);
  const dir = useDirection(rootRef);
  const service = useMachine(picker.machine, {
    id,
    ...colorPickerOptions(props, draft),
    dir,
    ...edits.events({
      change: (value, hex) => {
        setDraft(value);
        props.onChange?.(hex);
      },
      commit: (hex) => props.onCommit?.(hex),
    }),
  });
  const api = picker.connect(service, normalizeProps);
  const hex = pickerHex(api.value);
  const hexInputRef = useRef<HTMLInputElement>(null);
  const setValueRef = useRef<(value: string) => void>(() => {});
  // `draft` changes with each color the picker asks for, taken or not.
  useEffect(() => edits.show(hex), [edits, hex, draft]);
  useEffect(() => {
    setValueRef.current = (value: string) => api.setValue(value);
  });
  useEffect(() => {
    if (!api.open) return;
    const input = hexInputRef.current;
    if (!input) return;
    return edits.field(input, (value) => setValueRef.current(value));
  }, [api.open, edits]);
  return (
    <div
      {...api.getRootProps()}
      ref={rootRef}
      {...rootAttributes(props)}
      className={classes("acme-color-picker", props.className)}
      style={props.style}
    >
      <label {...api.getLabelProps()}>{props.label}</label>
      <div {...api.getControlProps()}>
        <button
          {...api.getTriggerProps()}
          type="button"
          className="acme-color-picker__trigger"
          aria-label={undefined}
          aria-labelledby={`${id}-value ${api.getLabelProps().id}`}
          aria-describedby={props.error || props.description ? `${id}-note` : undefined}
        >
          <span className="acme-color-picker__sample" style={{ background: hex }} />
          <span id={`${id}-value`}>{hex}</span>
        </button>
      </div>
      {(props.error || props.description) && (
        <span
          id={`${id}-note`}
          data-invalid={props.error ? "" : undefined}
          className="acme-color-picker__note"
        >
          {props.error ?? props.description}
        </span>
      )}
      <input {...api.getHiddenInputProps()} tabIndex={-1} aria-hidden="true" />
      <input type="hidden" name={props.name} value={hex} disabled={props.disabled} />
      {api.open && (
        <Portal>
          <div {...api.getPositionerProps()} className="acme-color-picker__positioner">
            <div
              {...api.getContentProps()}
              aria-label={props.label}
              className="acme-color-picker__surface"
            >
              <div {...api.getAreaProps()} className="acme-color-picker__area">
                <div {...api.getAreaBackgroundProps()} className="acme-color-picker__gradient" />
                <div
                  {...api.getAreaThumbProps()}
                  aria-label={labels.colorArea}
                  aria-roledescription={undefined}
                  aria-valuetext={hex}
                  className="acme-color-picker__thumb"
                />
              </div>
              <div
                {...api.getChannelSliderProps({ channel: "hue" })}
                className="acme-color-picker__hue"
              >
                <div
                  {...api.getChannelSliderTrackProps({ channel: "hue" })}
                  className="acme-color-picker__track"
                />
                <div
                  {...api.getChannelSliderThumbProps({ channel: "hue" })}
                  aria-label={labels.hue}
                  // Zag adds the color's name, in English.
                  aria-valuetext={api.getChannelValueText("hue")}
                  className="acme-color-picker__thumb"
                />
              </div>
              <div {...api.getSwatchGroupProps()} className="acme-color-picker__swatches">
                {pickerSwatches(props.swatches).map((value) => (
                  <button
                    key={value}
                    {...api.getSwatchTriggerProps({ value })}
                    type="button"
                    aria-label={value}
                    className="acme-color-picker__swatch"
                  />
                ))}
              </div>
              <label className="acme-color-picker__field">
                {labels.hexColor}
                <input
                  ref={hexInputRef}
                  aria-label={labels.hexColor}
                  aria-invalid={props.error ? true : undefined}
                  type="text"
                  spellCheck={false}
                  autoComplete="off"
                />
              </label>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
