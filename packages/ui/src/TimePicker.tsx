import { space } from "@acme/tokens";
import { check, circleX, clock } from "@acme/tokens/icons";
import {
  classes,
  createRowScroller,
  focusClearedField,
  type IsoTime,
  isControlled,
  isVirtual,
  keepListKeys,
  pageRowValue,
  readCssPx,
  rootAttributes,
  type SelectOption,
  sameRowProps,
  type TimePickerBaseProps,
  timeOptions,
  timePickerIds,
  timePickerLocale,
  underlayLayerStyle,
} from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import * as select from "@zag-js/select";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  memo,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useControllable, useFormReset } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { useModalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { useVirtualRows } from "./virtual-rows.ts";

export type { IsoTime } from "@acme/ui-core";

/** `className` and `style` are for the field, not for the list that opens from it. */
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
  const {
    label,
    value: given,
    defaultValue,
    onChange,
    min,
    max,
    step,
    placeholder,
    description,
    error,
    name,
    disabled = false,
    clearable = false,
    onClear,
    className,
    style,
  } = props;
  const labels = useLabels();
  const controlled = isControlled(props, "value");
  const [value, setValue, reset] = useControllable<IsoTime | undefined>(
    controlled,
    given,
    defaultValue,
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const rootRef = useRef<HTMLDivElement>(null);
  useFormReset(rootRef, controlled, reset);
  const locale = timePickerLocale(props.locale);
  const options = useMemo(
    () => timeOptions({ min, max, step, value }, locale),
    [min, max, step, value, locale],
  );
  const id = useId();
  const ids = timePickerIds(id);
  const invalid = error !== undefined;
  const collection = useMemo(
    () =>
      select.collection<SelectOption<IsoTime>>({
        items: options,
        itemToValue: (option) => option.value,
        itemToString: (option) => option.label,
      }),
    [options],
  );
  const [scroller] = useState(createRowScroller);
  // A step of a minute or two makes a list of hundreds of times, which draws the rows in view.
  const virtual = isVirtual(options);
  const service = useMachine(select.machine, {
    id,
    collection,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual ? scroller.reveal : undefined,
    value: value === undefined ? [] : [value],
    onValueChange: (details) => {
      const next = details.value[0];
      if (next !== undefined) setValue(next);
    },
    disabled,
    invalid,
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  });
  const api = select.connect(service, normalizeProps);
  // As in Select: a handler taken from the machine when the key comes reads whether a search
  // by typing is still under way.
  const current = () => select.connect(service, normalizeProps);
  // A span: the field is a button, which a <label> cannot point at.
  const { htmlFor: _for, ...labelProps } = api.getLabelProps();
  const {
    role: _role,
    "aria-invalid": _invalid,
    "aria-required": _required,
    onKeyDown: _onTriggerKeyDown,
    ...triggerProps
  } = api.getTriggerProps();
  const positioner = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const { onKeyDown: _onContentKeyDown, ...contentProps } = api.getContentProps();
  const content = {
    ...contentProps,
    onKeyDown: (event: KeyboardEvent) => {
      keepListKeys(
        event,
        surface.current,
        virtual
          ? (direction) =>
              pageRowValue(scroller, collection.items, current().highlightedValue, direction)
          : ".acme-time-picker__item:not([data-disabled])",
        (row) => api.setHighlightedValue(row),
      );
      (current().getContentProps().onKeyDown as KeyHandler | undefined)?.(event);
    },
  };
  useModalPopover(api.open, () => positioner.current);
  const present = usePresence(api.open, () => [surface.current]);
  const rows = useVirtualRows(
    scroller,
    virtual,
    collection.items,
    present,
    () => surface.current,
    ".acme-time-picker__item",
  );
  const positionerProps = api.getPositionerProps();
  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-time-picker", className),
        style,
      })}
      ref={rootRef}
    >
      <span {...labelProps} className="acme-time-picker__label">
        {label}
      </span>
      <div className="acme-time-picker__control">
        <button
          {...triggerProps}
          aria-labelledby={`${ids.value} ${labelProps.id}`}
          aria-describedby={invalid ? ids.error : description ? ids.description : undefined}
          onKeyDown={(event) => {
            const now = current();
            if (!now.open && (event.key === "Home" || event.key === "End")) return;
            (now.getTriggerProps().onKeyDown as KeyHandler | undefined)?.(event);
          }}
          type="button"
          className="acme-time-picker__trigger"
        >
          <span {...api.getValueTextProps()} id={ids.value} className="acme-time-picker__value">
            {api.valueAsString || placeholder}
          </span>
          <Icon icon={clock} size="sm" className="text-acme-field-placeholder" />
        </button>
        {clearable && !disabled && value !== undefined && (
          <button
            type="button"
            id={`${id}-clear`}
            aria-label={labels.clear}
            aria-labelledby={`${id}-clear ${labelProps.id}`}
            onClick={(event) => {
              setValue(undefined);
              onClear?.();
              focusClearedField(event.currentTarget);
            }}
            className="acme-time-picker__clear"
          >
            <Icon icon={circleX} size="sm" />
          </button>
        )}
      </div>
      <div className="acme-time-picker__footer">
        {!invalid && description && (
          <span id={ids.description} className="acme-time-picker__description">
            {description}
          </span>
        )}
        <span id={ids.error} className="acme-time-picker__error" aria-live="polite">
          {error}
        </span>
      </div>
      {/* What a form submits: the time as HH:MM, where the field shows it on the locale's clock. */}
      {name !== undefined && (
        <input type="hidden" name={name} value={value ?? ""} disabled={disabled} />
      )}
      {present && (
        <Portal>
          {api.open && (
            // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is
            <div
              className="acme-time-picker__underlay"
              style={underlayLayerStyle(positionerProps.style)}
              onMouseDown={(event) => event.preventDefault()}
            />
          )}
          <div {...positionerProps} ref={positioner} className="acme-time-picker__positioner">
            <div {...content} ref={surface} hidden={false} className="acme-time-picker__content">
              <div {...api.getListProps()} style={rows.style} className="acme-time-picker__list">
                {rows.items.map((option, offset) => (
                  <TimePickerRow
                    key={option.value}
                    label={option.label}
                    itemProps={api.getItemProps({ item: option })}
                    textProps={api.getItemTextProps({ item: option })}
                    selected={api.getItemState({ item: option }).selected}
                    position={rows.count === undefined ? undefined : rows.start + offset + 1}
                    count={rows.count}
                  />
                ))}
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}

type TimePickerRowProps = {
  label: string;
  itemProps: HTMLAttributes<HTMLElement>;
  textProps: HTMLAttributes<HTMLElement>;
  selected: boolean;
  /** Where the time is among them all, from 1, and how many there are, in a virtual list. */
  position: number | undefined;
  count: number | undefined;
};

/** One time of the list, drawn again only when what it shows changes (`sameRowProps`). */
const TimePickerRow = memo((props: TimePickerRowProps) => {
  const { label, itemProps, textProps, selected, position, count } = props;
  return (
    <div
      {...itemProps}
      aria-posinset={position}
      aria-setsize={count}
      className="acme-time-picker__item"
    >
      <span className="acme-time-picker__item-words">
        <span {...textProps} className="acme-time-picker__item-label">
          {label}
        </span>
      </span>
      {selected && <Icon icon={check} size="sm" />}
    </div>
  );
}, sameRowProps);
