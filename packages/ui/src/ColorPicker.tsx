import {
  classes,
  type ColorPickerBaseProps,
  colorPickerOptions,
  commitHex,
  pickerHex,
  pickerSwatches,
  rootAttributes,
} from "@acme/ui-core";
import * as picker from "@zag-js/color-picker";
import { normalizeProps, useMachine } from "@zag-js/react";
import { useId, useState } from "react";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps } from "./root.ts";
export type ColorPickerProps = ColorPickerBaseProps &
  RootProps & { onChange?: (value: string) => void; onCommit?: (value: string) => void };
export function ColorPicker(props: ColorPickerProps) {
  const labels = useLabels();
  const id = useId();
  const [draft, setDraft] = useState<picker.Color>();
  const service = useMachine(picker.machine, {
    id,
    ...colorPickerOptions(props, draft),
    onValueChange: (d: picker.ValueChangeDetails) => {
      setDraft(d.value);
      props.onChange?.(pickerHex(d.value));
    },
    onValueChangeEnd: (d: picker.ValueChangeDetails) => props.onCommit?.(pickerHex(d.value)),
  });
  const api = picker.connect(service, normalizeProps);
  const hex = pickerHex(api.value);
  return (
    <div
      {...api.getRootProps()}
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
          aria-describedby={props.error || props.description ? `${id}-note` : undefined}
        >
          <span className="acme-color-picker__sample" style={{ background: hex }} />
          {hex}
        </button>
      </div>
      {props.description ||
        (props.error && (
          <span
            id={`${id}-note`}
            data-invalid={props.error ? "" : undefined}
            className="acme-color-picker__note"
          >
            {props.error ?? props.description}
          </span>
        ))}
      <input {...api.getHiddenInputProps()} />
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
                  {...api.getChannelInputProps({ channel: "hex" })}
                  aria-label={labels.hexColor}
                  type="text"
                  onBlur={(e) =>
                    commitHex(e.currentTarget, hex, (value) => api.setValue(value), props.onCommit)
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                />
              </label>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
