import { space } from "@acme/tokens";
import { check, circleX, clock } from "@acme/tokens/icons";
import {
  classes,
  createRowScroller,
  type IsoTime,
  isControlled,
  isVirtual,
  keepListKeys,
  pageRowValue,
  readCssPx,
  type SelectOption,
  type TimePickerBaseProps,
  timeOptions,
  timePickerIds,
  timePickerLocale,
  underlayLayerStyle,
  focusClearedField,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import * as select from "@zag-js/select";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createMemo, createUniqueId, For, Show } from "solid-js";
import { createControllable, resetWithForm } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { modalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { createVirtualRows } from "./virtual-rows.ts";
import { withStyle } from "./zag-style.ts";

export type { IsoTime } from "@acme/ui-core";

export type TimePickerProps = TimePickerBaseProps &
  RootProps & {
    /** Called with the chosen time, as `HH:MM` on a 24-hour clock. */
    onChange?: (value: IsoTime) => void;
    /** Called when the person takes the time away with the control of `clearable`. */
    onClear?: () => void;
  };

type KeyHandler = (event: KeyboardEvent) => void;

/**
 * A field for choosing a time of day. Closed, it looks like a Select with a clock: the chosen
 * time on the locale's own clock ("9:30 AM", "09:30"). Pressed, it opens the times from `min` to
 * `max`, `step` minutes apart, under itself, with the chosen one in view; choosing one calls
 * `onChange` with it as `HH:MM` and closes the list.
 *
 * The field is a button that says it opens a list box, as a Select's does: the arrow keys move,
 * typing the hour jumps to it, and Enter chooses. Without `value` it keeps its own choice, from
 * `defaultValue`.
 */
export function TimePicker(props: TimePickerProps) {
  const id = createUniqueId();
  const labels = useLabels();
  const ids = timePickerIds(id);
  const invalid = () => props.error !== undefined;
  const controlled = () => isControlled(props, "value");
  const value = createControllable<IsoTime | undefined>({
    controlled,
    value: () => props.value,
    defaultValue: () => props.defaultValue,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  let element: HTMLDivElement | undefined;
  resetWithForm(() => element, controlled, value.reset);
  const options = createMemo(() =>
    timeOptions(
      { min: props.min, max: props.max, step: props.step, value: value.value() },
      timePickerLocale(props.locale),
    ),
  );
  const collection = createMemo(() =>
    select.collection<SelectOption<IsoTime>>({
      items: options(),
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
    }),
  );
  const scroller = createRowScroller();
  // A step of a minute or two makes a list of hundreds of times, which draws the rows in view.
  const virtual = createMemo(() => isVirtual(options()));
  const service = useMachine(select.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    collection: collection(),
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual() ? scroller.reveal : undefined,
    value: value.value() === undefined ? [] : [value.value() as IsoTime],
    onValueChange: (details: select.ValueChangeDetails<SelectOption<IsoTime>>) => {
      const next = details.value[0];
      if (next !== undefined) value.set(next);
    },
    disabled: props.disabled,
    invalid: invalid(),
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = createMemo(() => select.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  // As in Select: a handler taken from the machine when the key comes reads whether a search
  // by typing is still under way.
  const current = () => select.connect(service, normalizeProps);
  // A span: the field is a button, which a <label> cannot point at.
  const labelProps = createMemo(() => {
    const { for: _, ...rest } = api().getLabelProps() as JSX.LabelHTMLAttributes<HTMLElement>;
    return rest as JSX.HTMLAttributes<HTMLSpanElement>;
  });
  const triggerProps = createMemo(() => {
    const {
      role: _role,
      "aria-invalid": _invalid,
      "aria-required": _required,
      onKeyDown: _onKeyDown,
      ...rest
    } = api().getTriggerProps() as JSX.ButtonHTMLAttributes<HTMLButtonElement>;
    return {
      ...rest,
      onKeyDown: (event: KeyboardEvent) => {
        if (!api().open && (event.key === "Home" || event.key === "End")) return;
        (current().getTriggerProps().onKeyDown as KeyHandler | undefined)?.(event);
      },
    };
  });
  let positioner: HTMLDivElement | undefined;
  let surface: HTMLDivElement | undefined;
  modalPopover(
    () => api().open,
    () => positioner,
  );
  const present = createPresence(
    () => api().open,
    () => [surface],
  );
  const rows = createVirtualRows(
    scroller,
    virtual,
    () => collection().items,
    present,
    () => surface,
    ".acme-time-picker__item",
  );
  const content = mergeProps(
    () => {
      const { onKeyDown: _onKeyDown, ...rest } = api().getContentProps();
      return rest;
    },
    {
      onKeyDown: (event: KeyboardEvent) => {
        keepListKeys(
          event,
          surface,
          virtual()
            ? (direction) =>
                pageRowValue(scroller, collection().items, current().highlightedValue, direction)
            : ".acme-time-picker__item:not([data-disabled])",
          (value) => api().setHighlightedValue(value),
        );
        (current().getContentProps().onKeyDown as KeyHandler | undefined)?.(event);
      },
    },
  );
  return (
    <div
      {...root}
      ref={(node) => (element = node)}
      class={classes("acme-time-picker", props.class)}
    >
      <span {...labelProps()} class="acme-time-picker__label">
        {props.label}
      </span>
      <div class="acme-time-picker__control">
        <button
          {...triggerProps()}
          aria-labelledby={`${ids.value} ${labelProps().id}`}
          aria-describedby={invalid() ? ids.error : props.description ? ids.description : undefined}
          class="acme-time-picker__trigger"
        >
          <span {...api().getValueTextProps()} id={ids.value} class="acme-time-picker__value">
            {api().valueAsString || props.placeholder}
          </span>
          <Icon icon={clock} size="sm" class="text-acme-field-placeholder" />
        </button>
        <Show when={props.clearable && !props.disabled && value.value() !== undefined}>
          <button
            type="button"
            id={`${id}-clear`}
            aria-label={labels().clear}
            aria-labelledby={`${id}-clear ${labelProps().id}`}
            onClick={(event) => {
              value.set(undefined);
              props.onClear?.();
              focusClearedField(event.currentTarget);
            }}
            class="acme-time-picker__clear"
          >
            <Icon icon={circleX} size="sm" />
          </button>
        </Show>
      </div>
      <div class="acme-time-picker__footer">
        <Show when={!invalid() && props.description}>
          <span id={ids.description} class="acme-time-picker__description">
            {props.description}
          </span>
        </Show>
        <span id={ids.error} class="acme-time-picker__error" aria-live="polite">
          {props.error}
        </span>
      </div>
      {/* What a form submits: the time as HH:MM, where the field shows it on the locale's clock. */}
      <input
        type="hidden"
        name={props.name}
        value={value.value() ?? ""}
        disabled={props.disabled}
      />
      <Show when={present()}>
        <Portal>
          <Show when={api().open}>
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
            <div
              class="acme-time-picker__underlay"
              style={underlayLayerStyle(api().getPositionerProps().style)}
              onMouseDown={(event) => event.preventDefault()}
            />
          </Show>
          <div
            ref={(element) => (positioner = element)}
            {...api().getPositionerProps()}
            class="acme-time-picker__positioner"
          >
            <div
              {...content}
              ref={(element) => (surface = element)}
              hidden={false}
              class="acme-time-picker__content"
            >
              <div {...api().getListProps()} style={rows.style()} class="acme-time-picker__list">
                <For each={rows.items()}>
                  {(option, offset) => {
                    const itemProps = createItemProps(() => api().getItemProps({ item: option }));
                    const textProps = createItemProps(() =>
                      api().getItemTextProps({ item: option }),
                    );
                    const selected = createMemo(
                      () => api().getItemState({ item: option }).selected,
                    );
                    return (
                      <div
                        {...itemProps()}
                        aria-posinset={
                          rows.count() === undefined ? undefined : rows.start() + offset() + 1
                        }
                        aria-setsize={rows.count()}
                        class="acme-time-picker__item"
                      >
                        <span class="acme-time-picker__item-words">
                          <span {...textProps()} class="acme-time-picker__item-label">
                            {option.label}
                          </span>
                        </span>
                        <Show when={selected()}>
                          <Icon icon={check} size="sm" />
                        </Show>
                      </div>
                    );
                  }}
                </For>
              </div>
            </div>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
