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
    colorPickerEdits,
    colorPickerOptions,
    pickerHex,
    pickerSwatches,
  } from "@acme/ui-core";
  import * as picker from "@zag-js/color-picker";
  import { normalizeProps, useMachine } from "@zag-js/svelte";
  import { createDirection } from "./direction.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  let props: ColorPickerProps = $props();
  const labels = useLabels();
  const id = $props.id();
  let draft = $state.raw<picker.Color>();
  const edits = colorPickerEdits();
  const direction = createDirection();
  const service = useMachine(picker.machine, () => ({
    id,
    ...colorPickerOptions(props, draft),
    dir: direction.current,
    ...edits.events({
      change: (value, hex) => {
        draft = value;
        props.onChange?.(hex);
      },
      commit: (hex) => props.onCommit?.(hex),
    }),
  }));
  const api = $derived(picker.connect(service, normalizeProps));
  const hex = $derived(pickerHex(api.value));
  $effect(() => {
    // `draft` changes with each color the picker asks for, taken or not.
    void draft;
    edits.show(hex);
  });
</script>

<div
  {@attach direction.track}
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
      aria-label={undefined}
      aria-labelledby={id + "-value " + api.getLabelProps().id}
      aria-describedby={props.error || props.description ? id + "-note" : undefined}
      ><span class="acme-color-picker__sample" style:background={hex}></span><span
        id={id + "-value"}>{hex}</span
      ></button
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
              aria-roledescription={undefined}
              aria-valuetext={hex}
              class="acme-color-picker__thumb"
            ></div>
          </div>
          <div {...api.getChannelSliderProps({ channel: "hue" })} class="acme-color-picker__hue">
            <div
              {...api.getChannelSliderTrackProps({ channel: "hue" })}
              class="acme-color-picker__track"
            ></div>
            <!-- Zag adds the color's name to the value, in English. -->
            <div
              {...api.getChannelSliderThumbProps({ channel: "hue" })}
              aria-label={labels().hue}
              aria-valuetext={api.getChannelValueText("hue")}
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
              {@attach (input) => edits.field(input, (value) => api.setValue(value))}
              aria-label={labels().hexColor}
              aria-invalid={props.error ? true : undefined}
              type="text"
              spellcheck={false}
              autocomplete="off"
            /></label
          >
        </div>
      </div></Portal
    >{/if}
</div>
