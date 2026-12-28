import { space } from "@acme/tokens";
import { check, chevronsUpDown, circleX } from "@acme/tokens/icons";
import {
  classes,
  createRowScroller,
  focusClearedField,
  hiddenSelectOptions,
  isControlled,
  isVirtual,
  keepListKeys,
  keepSubmittedAfterReset,
  listedOptions,
  optionGroupId,
  optionSections,
  orderedValues,
  pageRowValue,
  readCssPx,
  rootAttributes,
  type SelectBaseProps,
  type SelectOption,
  selectedLabels,
  sameRowProps,
  selectOptionIds,
  underlayLayerStyle,
} from "@acme/ui-core";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import * as select from "@zag-js/select";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { useModalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { usePresence } from "./presence.ts";
import type { RootProps } from "./root.ts";
import { useVirtualRows } from "./virtual-rows.ts";

export type { SelectOption } from "@acme/ui-core";

/** `className` and `style` are for the field, not for the list that opens from it. */
export type SelectProps<Value extends string = string> = SelectBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
    /** Called with the chosen options of a select with `multiple`, in the options' order. */
    onValuesChange?: (values: Value[]) => void;
    /** Called when the person takes the choice away with the control of `clearable`. */
    onClear?: () => void;
  };

type KeyHandler = (event: KeyboardEvent) => void;

/**
 * A field for choosing one option from a list too long to show at once. Closed, it looks like a
 * TextField; pressed, it opens the list under itself with a Menu's surface, as wide as the
 * field. Choosing an option calls `onChange` and closes the list; a press outside or Escape
 * closes it too.
 *
 * The field is a button that says it opens a list box and whether the list is open. In the list
 * the arrow keys move, typing jumps to an option, and Enter chooses. The chosen option is
 * selected for assistive technology and marked with a check. Without `value` it keeps its own
 * choice, from `defaultValue`.
 *
 * With `multiple`, any number of options can be chosen: choosing one adds it or takes it away,
 * the list stays open, and `onValuesChange` gets them all. The list box says that several can
 * be chosen.
 *
 * A list of very many options (`VIRTUAL_ROWS_FROM`) draws only the rows in view, and each row
 * says where it is among them all. The keys and a search by typing reach every option.
 */
export function Select<Value extends string = string>(props: SelectProps<Value>) {
  const {
    label,
    options: givenOptions,
    value: given,
    defaultValue,
    onChange,
    placeholder,
    description,
    error,
    name,
    disabled = false,
    multiple = false,
    values: givenValues,
    defaultValues,
    onValuesChange,
    clearable = false,
    onClear,
    className,
    style,
  } = props;
  const labels = useLabels();
  const options = useMemo(() => listedOptions(givenOptions), [givenOptions]);
  const [value, setValue] = useControllable<Value | undefined>(
    isControlled(props, "value"),
    given,
    defaultValue,
    // A change always chooses an option.
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const [values, setValues] = useControllable<readonly Value[]>(
    isControlled(props, "values"),
    givenValues ?? [],
    defaultValues ?? [],
    (next) => onValuesChange?.([...next]),
  );
  const id = useId();
  const valueId = `${id}-value`;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = error !== undefined;
  const collection = useMemo(
    () =>
      select.collection<SelectOption<Value>>({
        items: [...options],
        itemToValue: (option) => option.value,
        itemToString: (option) => option.label,
        isItemDisabled: (option) => option.disabled === true,
      }),
    [options],
  );
  const [scroller] = useState(createRowScroller);
  const virtual = isVirtual(options);
  const service = useMachine(select.machine, {
    id,
    collection,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual ? scroller.reveal : undefined,
    value: multiple ? [...values] : value === undefined ? [] : [value],
    onValueChange: (details) => {
      if (multiple) {
        setValues(orderedValues(options, details.value as Value[]));
        return;
      }
      const next = details.value[0];
      if (next !== undefined) setValue(next as Value);
    },
    multiple,
    // Several are chosen one after another, so the list stays until the person closes it.
    closeOnSelect: !multiple,
    disabled,
    invalid,
    name,
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      // The list keeps this far from the window's edges.
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  });
  const api = select.connect(service, normalizeProps);
  // Zag's key handlers read whether a search by typing is under way when the field renders,
  // and a search ends on a timer, which renders nothing: long after a search, Space would
  // still search for a space instead of opening the list or choosing. A handler taken from
  // the machine when the key comes reads it then.
  const current = () => select.connect(service, normalizeProps);
  const hidden = useRef<HTMLSelectElement>(null);
  useEffect(
    () =>
      keepSubmittedAfterReset(hidden.current, () => select.connect(service, normalizeProps).value),
    [service],
  );
  // A span: the field is a button, which a <label> cannot point at. A press on it still
  // focuses the field.
  const { htmlFor: _for, ...labelProps } = api.getLabelProps();
  // A button that opens a list box, rather than Zag's combobox: named by the chosen option and
  // then the label, and described by the help or the error. The error is said there, so the
  // button itself does not claim to be invalid or required.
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
      // Ahead of Zag's handler, which skips a key that was already handled.
      keepListKeys(
        event,
        surface.current,
        virtual
          ? (direction) =>
              pageRowValue(scroller, collection.items, current().highlightedValue, direction)
          : ".acme-select__item:not([data-disabled])",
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
    ".acme-select__item",
  );
  const positionerProps = api.getPositionerProps();
  const hiddenOptions = hiddenSelectOptions(
    options,
    virtual,
    multiple ? values : value === undefined ? [] : [value],
    multiple ? (defaultValues ?? []) : defaultValue === undefined ? [] : [defaultValue],
  );
  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-select", className),
        style,
      })}
    >
      <span {...labelProps} className="acme-select__label">
        {label}
      </span>
      <div className="acme-select__control">
        <button
          {...triggerProps}
          aria-labelledby={`${valueId} ${labelProps.id}`}
          aria-describedby={invalid ? errorId : description ? descriptionId : undefined}
          onKeyDown={(event) => {
            const now = current();
            // Home and End leave a closed field to the page; Zag would choose the first or the
            // last option.
            if (!now.open && (event.key === "Home" || event.key === "End")) return;
            (now.getTriggerProps().onKeyDown as KeyHandler | undefined)?.(event);
          }}
          type="button"
          className="acme-select__trigger"
        >
          {/* The chosen option's label alone: the list's rows also hold a description and a
              check, which do not belong in the field. */}
          <span {...api.getValueTextProps()} id={valueId} className="acme-select__value">
            {(multiple ? selectedLabels(options, values) : api.valueAsString) || placeholder}
          </span>
          <Icon icon={chevronsUpDown} size="sm" className="text-acme-field-placeholder" />
        </button>
        {clearable && !disabled && (multiple ? values.length > 0 : value !== undefined) && (
          <button
            type="button"
            id={`${id}-clear`}
            aria-label={labels.clear}
            aria-labelledby={`${id}-clear ${labelProps.id}`}
            onClick={(event) => {
              if (multiple) setValues([]);
              else setValue(undefined);
              onClear?.();
              focusClearedField(event.currentTarget);
            }}
            className="acme-select__clear"
          >
            <Icon icon={circleX} size="sm" />
          </button>
        )}
      </div>
      {/* One line under the box: the help, or the error in its place. The error stays mounted as
          a live region so assistive technology announces it when it appears. */}
      <div className="acme-select__footer">
        {!invalid && description && (
          <span id={descriptionId} className="acme-select__description">
            {description}
          </span>
        )}
        <span id={errorId} className="acme-select__error" aria-live="polite">
          {error}
        </span>
      </div>
      {/* What a form submits; in a select of one, the first option stands for no choice. A list
          of very many options is taken out of the page's layout, where the browser would
          measure every option to size a field nobody sees: it is submitted and reset all the
          same, and only the browser's autofill passes it by. */}
      <select {...api.getHiddenSelectProps()} ref={hidden} hidden={virtual || undefined}>
        {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- Zag's props hide the select from assistive technology, which uses the trigger */}
        {!multiple && <option value="" />}
        {hiddenOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {present && (
        <Portal>
          {api.open && (
            // Takes a press outside, which then only closes the list. The focus stays in the
            // list until the list hands it back to the field.
            // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is
            <div
              className="acme-select__underlay"
              style={underlayLayerStyle(positionerProps.style)}
              onMouseDown={(event) => event.preventDefault()}
            />
          )}
          <div {...positionerProps} ref={positioner} className="acme-select__positioner">
            {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
            <div {...content} ref={surface} hidden={false} className="acme-select__content">
              <div {...api.getListProps()} style={rows.style} className="acme-select__list">
                {optionSections(rows.items, rows.start, virtual).map((section) => (
                  <div
                    key={section.key}
                    role={section.label === undefined ? "presentation" : "group"}
                    aria-labelledby={
                      section.label === undefined ? undefined : optionGroupId(id, section)
                    }
                    className="acme-select__group"
                  >
                    {section.label !== undefined && (
                      <div id={optionGroupId(id, section)} className="acme-select__group-label">
                        {section.label}
                      </div>
                    )}
                    {section.rows.map(({ option, index }) => {
                      const ids = selectOptionIds(id, index);
                      return (
                        <SelectRow
                          key={option.value}
                          option={option}
                          labelId={ids.label}
                          descriptionId={ids.description}
                          itemProps={api.getItemProps({ item: option })}
                          textProps={api.getItemTextProps({ item: option })}
                          selected={api.getItemState({ item: option }).selected}
                          position={rows.count === undefined ? undefined : index + 1}
                          count={rows.count}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}

type SelectRowProps = {
  option: SelectOption<string>;
  labelId: string;
  descriptionId: string;
  itemProps: HTMLAttributes<HTMLElement>;
  textProps: HTMLAttributes<HTMLElement>;
  selected: boolean;
  /** Where the option is among them all, from 1, and how many there are, in a virtual list. */
  position: number | undefined;
  count: number | undefined;
};

/** One option of the list, drawn again only when what it shows changes (`sameRowProps`). */
const SelectRow = memo((props: SelectRowProps) => {
  const { option, labelId, descriptionId, itemProps, textProps, selected, position, count } = props;
  return (
    // Named by its label alone, as the field shows it; the help line describes it.
    <div
      {...itemProps}
      aria-labelledby={labelId}
      aria-describedby={option.description ? descriptionId : undefined}
      aria-posinset={position}
      aria-setsize={count}
      className="acme-select__item"
    >
      <span className="acme-select__item-words">
        <span {...textProps} id={labelId} className="acme-select__item-label">
          {option.label}
        </span>
        {option.description && (
          <span id={descriptionId} className="acme-select__item-description">
            {option.description}
          </span>
        )}
      </span>
      {/* Unnamed, unlike a Menu's: the option itself reports that it is selected. */}
      {selected && <Icon icon={check} size="sm" />}
    </div>
  );
}, sameRowProps);
