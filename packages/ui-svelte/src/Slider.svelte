<!--
  @component
  Picks a number in a range—or with `range`, lower and upper bounds with two thumbs—by dragging,
  pressing the track, or using the arrow keys. The values snap to `step`.

  It is a slider named by its label with its value, minimum and maximum, and each arrow key moves
  it one step. Without `value` (or `values` for `range`) it keeps its own, from `defaultValue`
  (or `defaultValues`) or else `min` (or `[min, max]`).
-->
<script module lang="ts">
  import type { SliderBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type SliderProps = SliderBaseProps &
    RootProps & {
      onChange?: (value: number) => void;
      onValuesChange?: (values: [number, number]) => void;
      /** Called with the value once the person is done with a change: a press, or a key. */
      onChangeEnd?: (value: number) => void;
      /** The same for the bounds of a slider with `range`. */
      onValuesChangeEnd?: (values: [number, number]) => void;
    };
</script>

<script lang="ts">
  import {
    classes,
    createSliderEnd,
    focusRangeThumbOnPress,
    focusThumbOnPress,
    normalizeSliderRange,
    onSliderFormReset,
    rootAttributes,
    sliderArrowValue,
    sliderPageSize,
    sliderRangeValueText,
    sliderThumbLabel,
    sliderValueText,
    syncSliderInputs,
  } from "@acme/ui-core";
  import * as slider from "@zag-js/slider";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { controllable } from "./controllable.svelte.ts";
  import { createDirection } from "./direction.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";

  // `value` and `values` stay in the rest, where whether they are given at all can be asked.
  let {
    label,
    defaultValue,
    range = false,
    defaultValues,
    min = 0,
    max = 100,
    step = 1,
    disabled = false,
    showValue = false,
    name,
    locale,
    onChange,
    onValuesChange,
    onChangeEnd,
    onValuesChangeEnd,
    class: className,
    style,
    ...rest
  }: SliderProps = $props();

  const labels = useLabels();
  const singleControl = controllable(
    () => rest,
    "value",
    () => rest.value ?? min,
    () => defaultValue ?? min,
    () => onChange,
  );
  const rangeControl = controllable<readonly [number, number], [number, number]>(
    () => rest,
    "values",
    () => rest.values ?? [min, max],
    () => defaultValues ?? [min, max],
    () => onValuesChange,
  );
  const end = createSliderEnd<number>();
  const rangeEnd = createSliderEnd<[number, number]>();
  let root = $state<HTMLDivElement>();
  let resetting = false;
  const bounds = $derived(normalizeSliderRange(rangeControl.current, min, max));
  $effect(() =>
    onSliderFormReset(root, {
      controlled: () => (range ? rangeControl.controlled : singleControl.controlled),
      onResetting: (next) => {
        resetting = next;
      },
      reset: () => {
        if (range) rangeControl.reset();
        else singleControl.reset();
      },
      sync: () => syncSliderInputs(root, range ? bounds : [singleControl.current]),
    }),
  );
  const id = $props.id();
  const pageSize = $derived(sliderPageSize({ min, max, step }));
  const direction = createDirection();
  const service = useMachine(slider.machine, () => ({
    dir: direction.current,
    id,
    ids: rest.id !== undefined ? { root: rest.id } : undefined,
    name,
    value: range ? [bounds[0], bounds[1]] : [singleControl.current],
    onValueChange: (details: slider.ValueChangeDetails) => {
      if (resetting) return;
      if (range) {
        const next = normalizeSliderRange(
          [details.value[0] ?? min, details.value[1] ?? max],
          min,
          max,
        );
        rangeControl.set(next);
        rangeEnd.change(next);
        return;
      }
      const next = details.value[0] ?? min;
      singleControl.set(next);
      end.change(next);
    },
    onValueChangeEnd: () => {
      if (range) rangeEnd.end(onValuesChangeEnd);
      else end.end(onChangeEnd);
    },
    min,
    max,
    step,
    largeStep: pageSize,
    disabled,
    // The thumb's center is on the value, at the ends too; the band is inset to make room.
    thumbAlignment: "center" as const,
    getAriaValueText: (details: { value: number }) => sliderValueText(details.value, locale),
  }));
  const api = $derived(slider.connect(service, normalizeProps));
  let thumb0Element = $state<HTMLDivElement>();
  let thumb1Element = $state<HTMLDivElement>();
  const makeThumbProps = (index: 0 | 1) => {
    const raw = api.getThumbProps({ index });
    const base = range
      ? (() => {
          const { "aria-labelledby": _labelledBy, ...stripped } = raw;
          return stripped;
        })()
      : raw;
    return mergeProps(base, {
      ...(range ? { "aria-label": sliderThumbLabel(label, index, labels()) } : {}),
      // Up and Down move a horizontal slider too, as they move a native range input.
      onkeydown: (event: KeyboardEvent) => {
        if (disabled) return;
        const lo = range && index === 1 ? (api.value[0] ?? min) : min;
        const hi = range && index === 0 ? (api.value[1] ?? max) : max;
        const next = sliderArrowValue(event, {
          value: api.value[index] ?? (index === 0 ? min : max),
          min: lo,
          max: hi,
          step,
          pageSize,
        });
        if (next !== undefined) {
          event.preventDefault();
          api.setThumbValue(index, next);
        }
      },
    });
  };
  const thumb0 = $derived(makeThumbProps(0));
  const thumb1 = $derived(range ? makeThumbProps(1) : undefined);
  const control = $derived(
    mergeProps(api.getControlProps(), {
      // No focus ring after a press. This handler runs before Zag's.
      onpointerdown: (event: PointerEvent) => {
        if (disabled) return;
        if (!range) {
          focusThumbOnPress(event, thumb0Element);
          return;
        }
        focusRangeThumbOnPress(event, thumb0Element, thumb1Element);
      },
    }),
  );
  const shownText = $derived(
    range
      ? sliderRangeValueText([api.value[0] ?? bounds[0], api.value[1] ?? bounds[1]], locale)
      : sliderValueText(api.value[0] ?? singleControl.current, locale),
  );
</script>

<!-- A group named by the label, around the label, the value and the slider. Not a fieldset:
     that is for a set of fields, and this is one slider and its label. The app's style is merged
     with the one the machine writes on the root. -->
<div
  {@attach direction.track}
  bind:this={root}
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-slider", className),
    style,
  })}
  data-range={range ? "" : undefined}
  role="group"
  aria-labelledby={api.getLabelProps().id}
>
  <!-- Zag's props give it `for`, the hidden input's id. -->
  <label {...api.getLabelProps()} class="acme-slider__label">{label}</label>
  {#if showValue}
    <!-- Read when asked for, not at every step: the slider itself announces its value. -->
    <output {...api.getValueTextProps()} aria-live="off" class="acme-slider__output"
      >{shownText}</output
    >
  {/if}
  <div {...control} class="acme-slider__control">
    <div {...api.getTrackProps()} class="acme-slider__track">
      <div {...api.getRangeProps()} class="acme-slider__range"></div>
    </div>
    <div {...thumb0} bind:this={thumb0Element} class="acme-slider__thumb">
      <input {...api.getHiddenInputProps({ index: 0, name })} />
    </div>
    {#if range && thumb1}
      <div {...thumb1} bind:this={thumb1Element} class="acme-slider__thumb">
        <input {...api.getHiddenInputProps({ index: 1, name })} />
      </div>
    {/if}
  </div>
</div>
