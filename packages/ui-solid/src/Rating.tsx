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
} from "@acme/ui-core";
import { createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { createControllable, resetWithForm } from "./controllable.ts";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

export type { RatingSize } from "@acme/ui-core";
export type RatingProps = RatingBaseProps & RootProps & { onChange?: (value: number) => void };

export function Rating(props: RatingProps) {
  const defaults = useDefaults("Rating");
  const labelId = createUniqueId();
  const max = () => ratingMax(props.max);
  const half = () => props.allowHalf ?? false;
  const readOnly = () => props.readOnly ?? false;
  const disabled = () => props.disabled ?? false;
  const size = () => props.size ?? defaults().size ?? "md";
  const controlled = () => isControlled(props, "value");
  const state = createControllable<number>({
    controlled,
    value: () => ratingValue(props.value, max(), half()),
    defaultValue: () => ratingValue(props.defaultValue, max(), half()),
    onChange: (next) => props.onChange?.(next),
  });
  let rootElement: HTMLDivElement | undefined;
  let controlElement: HTMLDivElement | undefined;
  resetWithForm(() => rootElement, controlled, state.reset);
  const value = createMemo(() => ratingValue(state.value(), max(), half()));
  const [hovered, setHovered] = createSignal<number | null>(null);
  const items = createMemo(() => ratingItems(max()));

  return (
    <div
      ref={(element) => {
        rootElement = element;
      }}
      {...rootAttributes(props)}
      class={classes("acme-rating", props.class)}
      style={props.style}
    >
      <label id={labelId}>{props.label}</label>
      <div
        ref={(element) => {
          controlElement = element;
        }}
        role="radiogroup"
        aria-labelledby={labelId}
        aria-readonly={readOnly() ? "true" : undefined}
        aria-disabled={disabled() ? "true" : undefined}
        class="acme-rating__control"
        onPointerLeave={() => setHovered(null)}
      >
        <For each={items()}>
          {(index) => {
            const starState = () =>
              ratingStarState(index, value(), hovered(), max(), {
                readOnly: readOnly(),
                disabled: disabled(),
              });
            return (
              <button
                type="button"
                role="radio"
                aria-checked={starState().checked ? "true" : "false"}
                aria-label={starState().label}
                disabled={disabled()}
                tabindex={starState().tabIndex}
                data-highlighted={starState().highlighted ? "" : undefined}
                data-half={starState().half ? "" : undefined}
                data-disabled={disabled() ? "" : undefined}
                data-readonly={readOnly() ? "" : undefined}
                class="acme-rating__item"
                onPointerMove={(e) => {
                  if (!readOnly() && !disabled()) setHovered(ratingAtPointer(e, index, half()));
                }}
                onClick={(e) => {
                  if (!readOnly() && !disabled()) state.set(ratingAtClick(e, index, half()));
                }}
                onKeyDown={(e) => {
                  if (readOnly() || disabled() || e.altKey || e.ctrlKey || e.metaKey) return;
                  const rtl =
                    controlElement !== undefined &&
                    getComputedStyle(controlElement).direction === "rtl";
                  const next = ratingKeyNext(value(), e.key, max(), half(), rtl);
                  if (next === undefined) return;
                  e.preventDefault();
                  state.set(next);
                  const focusTarget =
                    controlElement?.querySelectorAll<HTMLButtonElement>(".acme-rating__item")[
                      ratingFocusIndex(next, max()) - 1
                    ];
                  focusTarget?.focus();
                }}
              >
                <Icon icon={star} size={size()} />
                <span class="acme-rating__fill">
                  <Icon icon={star} size={size()} filled />
                </span>
              </button>
            );
          }}
        </For>
      </div>
      <Show when={props.name}>
        {(name) => (
          <input type="hidden" name={name()} value={String(value())} disabled={disabled()} />
        )}
      </Show>
    </div>
  );
}
