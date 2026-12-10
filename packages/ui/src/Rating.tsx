import { star } from "@acme/tokens/icons";
import {
  classes,
  isControlled,
  type RatingBaseProps,
  ratingAtClick,
  ratingAtPointer,
  ratingFocusIndex,
  ratingItems,
  ratingKeyNext,
  ratingMax,
  ratingStarState,
  ratingValue,
  rootAttributes,
} from "@acme/ui-core";
import { useId, useRef, useState } from "react";
import { useControllable, useFormReset } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps } from "./root.ts";

export type { RatingSize } from "@acme/ui-core";
export type RatingProps = RatingBaseProps & RootProps & { onChange?: (value: number) => void };

export function Rating(props: RatingProps) {
  const defaults = useDefaults("Rating");
  const labelId = useId();
  const max = ratingMax(props.max);
  const half = props.allowHalf ?? false;
  const readOnly = props.readOnly ?? false;
  const disabled = props.disabled ?? false;
  const size = props.size ?? defaults.size ?? "md";
  const controlled = isControlled(props, "value");
  const [rawValue, setValue, reset] = useControllable<number>(
    controlled,
    ratingValue(props.value, max, half),
    ratingValue(props.defaultValue, max, half),
    (next) => props.onChange?.(next),
  );
  const value = ratingValue(rawValue, max, half);
  const [hovered, setHovered] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  useFormReset(rootRef, controlled, reset);
  const items = ratingItems(max);

  return (
    <div
      ref={rootRef}
      {...rootAttributes(props)}
      className={classes("acme-rating", props.className)}
      style={props.style}
    >
      <label id={labelId}>{props.label}</label>
      <div
        ref={controlRef}
        role="radiogroup"
        aria-labelledby={labelId}
        aria-readonly={readOnly ? "true" : undefined}
        aria-disabled={disabled ? "true" : undefined}
        className="acme-rating__control"
        onPointerLeave={() => setHovered(null)}
      >
        {items.map((index) => {
          const state = ratingStarState(index, value, hovered, max, { readOnly, disabled });
          return (
            <button
              key={index}
              type="button"
              role="radio"
              aria-checked={state.checked}
              aria-label={state.label}
              disabled={disabled}
              tabIndex={state.tabIndex}
              data-highlighted={state.highlighted ? "" : undefined}
              data-half={state.half ? "" : undefined}
              data-disabled={disabled ? "" : undefined}
              data-readonly={readOnly ? "" : undefined}
              className="acme-rating__item"
              onPointerMove={(e) => {
                if (!readOnly && !disabled) setHovered(ratingAtPointer(e, index, half));
              }}
              onClick={(e) => {
                if (!readOnly && !disabled) setValue(ratingAtClick(e, index, half));
              }}
              onKeyDown={(e) => {
                if (readOnly || disabled || e.altKey || e.ctrlKey || e.metaKey) return;
                const rtl =
                  controlRef.current !== null &&
                  getComputedStyle(controlRef.current).direction === "rtl";
                const next = ratingKeyNext(value, e.key, max, half, rtl);
                if (next === undefined) return;
                e.preventDefault();
                setValue(next);
                const focusTarget =
                  controlRef.current?.querySelectorAll<HTMLButtonElement>(".acme-rating__item")[
                    ratingFocusIndex(next, max) - 1
                  ];
                focusTarget?.focus();
              }}
            >
              <Icon icon={star} size={size} />
              <span className="acme-rating__fill">
                <Icon icon={star} size={size} filled />
              </span>
            </button>
          );
        })}
      </div>
      {props.name ? (
        <input type="hidden" name={props.name} value={String(value)} disabled={disabled} />
      ) : null}
    </div>
  );
}
