import {
  classes,
  createSliderEnd,
  focusRangeThumbOnPress,
  focusThumbOnPress,
  isControlled,
  normalizeSliderRange,
  onSliderFormReset,
  rootAttributes,
  type SliderBaseProps,
  sliderArrowValue,
  sliderPageSize,
  sliderRangeValueText,
  sliderThumbLabel,
  sliderValueText,
  syncSliderInputs,
} from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import * as slider from "@zag-js/slider";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useControllable } from "./controllable.ts";
import { useDirection } from "./direction.ts";
import { useLabels } from "./Labels.tsx";
import { useMergedProps } from "./merged-props.ts";
import type { RootProps } from "./root.ts";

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
  const {
    label,
    value: given,
    onChange,
    range = false,
    values: givenValues,
    defaultValues,
    onValuesChange,
    onChangeEnd,
    onValuesChangeEnd,
    min = 0,
    max = 100,
    step = 1,
    defaultValue = min,
    disabled = false,
    showValue = false,
    name,
    locale,
    className,
    style,
  } = props;
  const labels = useLabels();
  const singleControlled = isControlled(props, "value");
  const rangeControlled = isControlled(props, "values");
  const [current, setValue, resetSingle] = useControllable(
    singleControlled,
    given,
    defaultValue,
    onChange,
  );
  const [currentRange, setRange, resetRange] = useControllable<readonly [number, number]>(
    rangeControlled,
    givenValues ?? [min, max],
    defaultValues ?? [min, max],
    (next) => onValuesChange?.([next[0], next[1]]),
  );
  const [end] = useState(createSliderEnd<number>);
  const [rangeEnd] = useState(createSliderEnd<[number, number]>);
  const rootRef = useRef<HTMLDivElement>(null);
  const resettingRef = useRef(false);
  // Given as `undefined`, the value holds the thumb at `min`.
  const value = current ?? min;
  const bounds = normalizeSliderRange(currentRange, min, max);
  const latestRef = useRef({
    controlled: range ? rangeControlled : singleControlled,
    reset: range ? resetRange : resetSingle,
    values: (range ? bounds : [value]) as readonly number[],
  });
  useLayoutEffect(() => {
    latestRef.current = {
      controlled: range ? rangeControlled : singleControlled,
      reset: range ? resetRange : resetSingle,
      values: range ? bounds : [value],
    };
  });
  useEffect(
    () =>
      onSliderFormReset(rootRef.current, {
        controlled: () => latestRef.current.controlled,
        onResetting: (resetting) => {
          resettingRef.current = resetting;
        },
        reset: () => latestRef.current.reset(),
        sync: () => syncSliderInputs(rootRef.current, latestRef.current.values),
      }),
    [],
  );
  const pageSize = sliderPageSize({ min, max, step });
  const dir = useDirection(rootRef);
  const service = useMachine(slider.machine, {
    dir,
    id: useId(),
    name,
    value: range ? [bounds[0], bounds[1]] : [value],
    onValueChange: (details) => {
      if (resettingRef.current) return;
      if (range) {
        const next = normalizeSliderRange(
          [details.value[0] ?? min, details.value[1] ?? max],
          min,
          max,
        );
        setRange(next);
        rangeEnd.change(next);
        return;
      }
      const next = details.value[0] ?? min;
      setValue(next);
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
    thumbAlignment: "center",
    getAriaValueText: (details) => sliderValueText(details.value, locale),
  });
  const api = slider.connect(service, normalizeProps);
  const thumb0Ref = useRef<HTMLDivElement>(null);
  const thumb1Ref = useRef<HTMLDivElement>(null);
  const makeThumbProps = (index: 0 | 1) => {
    const raw = api.getThumbProps({ index });
    const base = range ? { ...raw, "aria-labelledby": undefined } : raw;
    return mergeProps(base, {
      ...(range ? { "aria-label": sliderThumbLabel(label, index, labels) } : {}),
      onKeyDown: (event: { key: string; shiftKey: boolean; preventDefault(): void }) => {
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
  const thumb0 = makeThumbProps(0);
  const thumb1 = range ? makeThumbProps(1) : undefined;
  const control = useMergedProps(api.getControlProps(), {
    // No focus ring after a press. This handler runs before Zag's.
    onPointerDown: (event: { button: number; clientX?: number }) => {
      if (disabled) return;
      if (!range) {
        focusThumbOnPress(event, thumb0Ref.current);
        return;
      }
      focusRangeThumbOnPress(event, thumb0Ref.current, thumb1Ref.current);
    },
  });
  const shownText = range
    ? sliderRangeValueText([api.value[0] ?? bounds[0], api.value[1] ?? bounds[1]], locale)
    : sliderValueText(api.value[0] ?? value, locale);

  return (
    // A group named by the label, around the label, the value and the slider. Not a fieldset:
    // that is for a set of fields, and this is one slider and its label.
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-slider", className),
        style,
      })}
      data-range={range ? "" : undefined}
      ref={rootRef}
      role="group"
      aria-labelledby={api.getLabelProps().id}
    >
      {/* Zag's props give it `htmlFor`, the hidden input's id. */}
      <label {...api.getLabelProps()} className="acme-slider__label">
        {label}
      </label>
      {showValue && (
        // Read when asked for, not at every step: the slider itself announces its value.
        <output {...api.getValueTextProps()} aria-live="off" className="acme-slider__output">
          {shownText}
        </output>
      )}
      <div {...control} className="acme-slider__control">
        <div {...api.getTrackProps()} className="acme-slider__track">
          <div {...api.getRangeProps()} className="acme-slider__range" />
        </div>
        <div {...thumb0} ref={thumb0Ref} className="acme-slider__thumb">
          <input {...api.getHiddenInputProps({ index: 0, name })} />
        </div>
        {range && thumb1 && (
          <div {...thumb1} ref={thumb1Ref} className="acme-slider__thumb">
            <input {...api.getHiddenInputProps({ index: 1, name })} />
          </div>
        )}
      </div>
    </div>
  );
}
