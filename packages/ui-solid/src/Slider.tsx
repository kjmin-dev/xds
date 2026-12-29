import {
  createSliderEnd,
  classes,
  focusRangeThumbOnPress,
  focusThumbOnPress,
  isControlled,
  normalizeSliderRange,
  onSliderFormReset,
  type SliderBaseProps,
  sliderArrowValue,
  sliderPageSize,
  sliderRangeValueText,
  sliderThumbLabel,
  sliderValueText,
  syncSliderInputs,
} from "@acme/ui-core";
import * as slider from "@zag-js/slider";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, Show, untrack } from "solid-js";
import { createControllable } from "./controllable.ts";
import { createDirection } from "./direction.ts";
import { useLabels } from "./Labels.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withStyle } from "./zag-style.ts";

export type SliderProps = SliderBaseProps &
  RootProps & {
    onChange?: (value: number) => void;
    onValuesChange?: (values: [number, number]) => void;
    /** Called with the value once the person is done with a change: as a press ends, and after a key. */
    onChangeEnd?: (value: number) => void;
    /** The same for the bounds of a slider with `range`. */
    onValuesChangeEnd?: (values: [number, number]) => void;
  };

/**
 * Picks a number in a range—or with `range`, lower and upper bounds with two thumbs—by dragging,
 * pressing the track, or using the arrow keys. The values snap to `step`.
 */
export function Slider(props: SliderProps) {
  const id = createUniqueId();
  const labels = useLabels();
  const range = () => props.range ?? false;
  const min = () => props.min ?? 0;
  const max = () => props.max ?? 100;
  const step = () => props.step ?? 1;
  const pageSize = () => sliderPageSize({ min: min(), max: max(), step: step() });
  const singleControlled = () => isControlled(props, "value");
  const rangeControlled = () => isControlled(props, "values");
  const single = createControllable({
    controlled: singleControlled,
    value: () => props.value ?? min(),
    defaultValue: () => props.defaultValue ?? min(),
    onChange: (next) => props.onChange?.(next),
  });
  const rangeState = createControllable<readonly [number, number]>({
    controlled: rangeControlled,
    value: () => props.values ?? [min(), max()],
    defaultValue: () => props.defaultValues ?? [min(), max()],
    onChange: (next) => props.onValuesChange?.([next[0], next[1]]),
  });
  const end = createSliderEnd<number>();
  const rangeEnd = createSliderEnd<[number, number]>();
  let rootElement: HTMLDivElement | undefined;
  let resetting = false;
  const bounds = createMemo(() => normalizeSliderRange(rangeState.value(), min(), max()));
  const controlled = () => (range() ? rangeControlled() : singleControlled());
  createEffect(controlled, () =>
    onSliderFormReset(rootElement, {
      controlled: () => untrack(controlled),
      onResetting: (next) => {
        resetting = next;
      },
      reset: () => (untrack(range) ? rangeState.reset() : single.reset()),
      sync: () =>
        syncSliderInputs(rootElement, untrack(range) ? untrack(bounds) : [untrack(single.value)]),
    }),
  );
  const { direction, directionRef } = createDirection();
  const service = useMachine(slider.machine, () => ({
    dir: direction(),
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    name: props.name,
    value: range() ? [bounds()[0], bounds()[1]] : [single.value()],
    onValueChange: (details: slider.ValueChangeDetails) => {
      if (resetting) return;
      if (range()) {
        const next = normalizeSliderRange(
          [details.value[0] ?? min(), details.value[1] ?? max()],
          min(),
          max(),
        );
        rangeState.set(next);
        rangeEnd.change(next);
        return;
      }
      const next = details.value[0] ?? min();
      single.set(next);
      end.change(next);
    },
    onValueChangeEnd: () => {
      if (range()) rangeEnd.end(props.onValuesChangeEnd);
      else end.end(props.onChangeEnd);
    },
    min: min(),
    max: max(),
    step: step(),
    largeStep: pageSize(),
    disabled: props.disabled,
    // The thumb's center is on the value, at the ends too; the band is inset to make room.
    thumbAlignment: "center" as const,
    getAriaValueText: (details: { value: number }) => sliderValueText(details.value, props.locale),
  }));
  const api = createMemo(() => slider.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const makeThumbProps = (index: 0 | 1) =>
    mergeProps(
      () => {
        const base = api().getThumbProps({ index });
        if (!range()) return base;
        // Strip Zag's aria-labelledby so Chrome uses each thumb's own start/end aria-label.
        const { "aria-labelledby": _labelledBy, ...rest } = base;
        return {
          ...rest,
          "aria-label": sliderThumbLabel(props.label, index, labels()),
        };
      },
      {
        // Zag gives `draggable: false`, and Solid removes an attribute whose value is false.
        // `draggable` is not a boolean attribute: without it the thumb is "auto", so "false" has
        // to be written out, as the other web libraries write it.
        draggable: "false" as const,
        // Up and Down move a horizontal slider too, as they move a native range input.
        onKeyDown: (event: KeyboardEvent) => {
          if (props.disabled) return;
          const lo = range() && index === 1 ? (api().value[0] ?? min()) : min();
          const hi = range() && index === 0 ? (api().value[1] ?? max()) : max();
          const next = sliderArrowValue(event, {
            value: api().value[index] ?? (index === 0 ? min() : max()),
            min: lo,
            max: hi,
            step: step(),
            pageSize: pageSize(),
          });
          if (next !== undefined) {
            event.preventDefault();
            api().setThumbValue(index, next);
          }
        },
      },
    );
  const thumb0 = makeThumbProps(0);
  const thumb1 = makeThumbProps(1);
  let thumb0Element: HTMLDivElement | undefined;
  let thumb1Element: HTMLDivElement | undefined;
  const control = mergeProps(() => api().getControlProps(), {
    // No focus ring after a press. This handler runs before Zag's.
    onPointerDown: (event: PointerEvent) => {
      if (props.disabled) return;
      if (!range()) {
        focusThumbOnPress(event, thumb0Element);
        return;
      }
      focusRangeThumbOnPress(event, thumb0Element, thumb1Element);
    },
  });
  const shownText = () =>
    range()
      ? sliderRangeValueText(
          [api().value[0] ?? bounds()[0], api().value[1] ?? bounds()[1]],
          props.locale,
        )
      : sliderValueText(api().value[0] ?? single.value(), props.locale);

  return (
    // A group named by the label, around the label, the value and the slider. Not a fieldset:
    // that is for a set of fields, and this is one slider and its label.
    <div
      {...root}
      data-range={range() ? "" : undefined}
      ref={(element) => {
        rootElement = element;
        directionRef(element);
      }}
      role="group"
      aria-labelledby={api().getLabelProps().id}
      class={classes("acme-slider", props.class)}
    >
      {/* Zag's props give it `for`, the hidden input's id. */}
      <label {...api().getLabelProps()} class="acme-slider__label">
        {props.label}
      </label>
      <Show when={props.showValue}>
        {/* Read when asked for, not at every step: the slider itself announces its value. */}
        <output {...api().getValueTextProps()} aria-live="off" class="acme-slider__output">
          {shownText()}
        </output>
      </Show>
      <div {...control} class="acme-slider__control">
        <div {...api().getTrackProps()} class="acme-slider__track">
          <div {...api().getRangeProps()} class="acme-slider__range" />
        </div>
        <div {...thumb0} ref={(element) => (thumb0Element = element)} class="acme-slider__thumb">
          <input {...api().getHiddenInputProps({ index: 0, name: props.name })} />
        </div>
        <Show when={range()}>
          <div {...thumb1} ref={(element) => (thumb1Element = element)} class="acme-slider__thumb">
            <input {...api().getHiddenInputProps({ index: 1, name: props.name })} />
          </div>
        </Show>
      </div>
    </div>
  );
}
