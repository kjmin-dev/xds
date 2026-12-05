<script module lang="ts">
  import type { ColorPickerBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type ColorPickerProps = ColorPickerBaseProps &
    RootProps & { onChange?: (value: string) => void; onCommit?: (value: string) => void };
</script>

<script lang="ts">
  import {
    classes,
    rootAttributes,
    colorPickerOptions,
    commitHex,
    pickerHex,
    pickerSwatches,
  } from "@acme/ui-core";
  import * as picker from "@zag-js/color-picker";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  let props: ColorPickerProps = $props();
  const labels = useLabels();
  const id = $props.id();
  let draft = $state.raw<picker.Color>();
  const service = useMachine(picker.machine, () => ({
    id,
    ...colorPickerOptions(props, draft),
    onValueChange: (d: picker.ValueChangeDetails) => {
      draft = d.value;
      props.onChange?.(pickerHex(d.value));
    },
    onValueChangeEnd: (d: picker.ValueChangeDetails) => props.onCommit?.(pickerHex(d.value)),
  }));
  const api = $derived(picker.connect(service, normalizeProps));
  const hex = $derived(pickerHex(api.value));
</script>

<div
  {...api.getRootProps()}
  {...rootAttributes(props)}
  class={classes("acme-color-picker", props.class)}
  style={props.style}
>
  <label {...api.getLabelProps()}>{props.label}</label>
  <div {...api.getControlProps()}>
    <button
      {...api.getTriggerProps()}
      type="button"
      class="acme-color-picker__trigger"
      aria-describedby={props.error || props.description ? id + "-note" : undefined}
      ><span class="acme-color-picker__sample" style:background={hex}></span>{hex}</button
    >
  </div>
  {#if props.error || props.description}<span
      id={id + "-note"}
      data-invalid={props.error ? "" : undefined}
      class="acme-color-picker__note">{props.error ?? props.description}</span
    >{/if}
  <input {...api.getHiddenInputProps()} aria-hidden="true" /><input
    type="hidden"
    name={props.name}
    value={hex}
    disabled={props.disabled}
  />
  {#if api.open}<Portal
      ><div {...api.getPositionerProps()} class="acme-color-picker__positioner">
        <div {...api.getContentProps()} aria-label={props.label} class="acme-color-picker__surface">
          <div {...api.getAreaProps()} class="acme-color-picker__area">
            <div {...api.getAreaBackgroundProps()} class="acme-color-picker__gradient"></div>
            <div
              {...api.getAreaThumbProps()}
              aria-label={labels().colorArea}
              class="acme-color-picker__thumb"
            ></div>
          </div>
          <div {...api.getChannelSliderProps({ channel: "hue" })} class="acme-color-picker__hue">
            <div
              {...api.getChannelSliderTrackProps({ channel: "hue" })}
              class="acme-color-picker__track"
            ></div>
            <div
              {...api.getChannelSliderThumbProps({ channel: "hue" })}
              aria-label={labels().hue}
              class="acme-color-picker__thumb"
            ></div>
          </div>
          <div {...api.getSwatchGroupProps()} class="acme-color-picker__swatches">
            {#each pickerSwatches(props.swatches) as value (value)}<button
                {...api.getSwatchTriggerProps({ value })}
                type="button"
                aria-label={value}
                class="acme-color-picker__swatch"
              ></button>{/each}
          </div>
          <label class="acme-color-picker__field"
            >{labels().hexColor}<input
              {...api.getChannelInputProps({ channel: "hex" })}
              aria-label={labels().hexColor}
              type="text"
              onblur={(e) =>
                commitHex(e.currentTarget, hex, (v) => api.setValue(v), props.onCommit)}
              onkeydown={(e) => {
                if (e.key === "Enter" && !e.isComposing) {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
              }}
            /></label
          >
        </div>
      </div></Portal
    >{/if}
</div>
