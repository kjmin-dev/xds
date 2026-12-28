import { space } from "@acme/tokens";
import { check, chevronsUpDown, circleX } from "@acme/tokens/icons";
import {
  classes,
  createRowScroller,
  hiddenSelectOptions,
  isControlled,
  isVirtual,
  keepListKeys,
  keepSubmittedAfterReset,
  orderedValues,
  pageRowValue,
  readCssPx,
  type SelectBaseProps,
  type SelectOption,
  selectedLabels,
  selectOptionIds,
  underlayLayerStyle,
  focusClearedField,
  listedOptions,
  optionGroupId,
  optionSections,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import * as select from "@zag-js/select";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createUniqueId, For, Show, untrack } from "solid-js";
import { createControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { modalPopover } from "./modal-popover.ts";
import { Portal } from "./portal.tsx";
import { createPresence } from "./presence.ts";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { createVirtualRows } from "./virtual-rows.ts";
import { withStyle } from "./zag-style.ts";

export type { SelectOption } from "@acme/ui-core";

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
 * selected for assistive technology and marked with a check.
 *
 * Without `value` it keeps its own choice, from `defaultValue`. Given `value`, even as
 * `undefined`, it shows that.
 *
 * With `multiple`, any number of options can be chosen: choosing one adds it or takes it away,
 * the list stays open, and `onValuesChange` gets them all. The list box says that several can
 * be chosen.
 */
export function Select<Value extends string = string>(props: SelectProps<Value>) {
  const id = createUniqueId();
  const labels = useLabels();
  const options = createMemo(() => listedOptions(props.options));
  const valueId = `${id}-value`;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = () => props.error !== undefined;
  const value = createControllable<Value | undefined>({
    controlled: () => isControlled(props, "value"),
    value: () => props.value,
    defaultValue: () => props.defaultValue,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  const values = createControllable<readonly Value[]>({
    controlled: () => isControlled(props, "values"),
    value: () => props.values ?? [],
    defaultValue: () => props.defaultValues ?? [],
    onChange: (next) => props.onValuesChange?.([...next]),
  });
  const multiple = () => props.multiple ?? false;
  const collection = createMemo(() =>
    select.collection<SelectOption<Value>>({
      items: [...options()],
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
      isItemDisabled: (option) => option.disabled === true,
    }),
  );
  const scroller = createRowScroller();
  const virtual = createMemo(() => isVirtual(options()));
  const hiddenOptions = createMemo(() =>
    hiddenSelectOptions(
      options(),
      virtual(),
      multiple() ? values.value() : value.value() === undefined ? [] : [value.value() as Value],
      multiple()
        ? (props.defaultValues ?? [])
        : props.defaultValue === undefined
          ? []
          : [props.defaultValue],
    ),
  );
  const service = useMachine(select.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    collection: collection(),
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual() ? scroller.reveal : undefined,
    value: multiple()
      ? [...values.value()]
      : value.value() === undefined
        ? []
        : [value.value() as Value],
    onValueChange: (details: select.ValueChangeDetails<SelectOption<Value>>) => {
      if (multiple()) {
        values.set(orderedValues(options(), details.value as Value[]));
        return;
      }
      const next = details.value[0];
      if (next !== undefined) value.set(next as Value);
    },
    multiple: multiple(),
    // Several are chosen one after another, so the list stays until the person closes it.
    closeOnSelect: !multiple(),
    disabled: props.disabled,
    invalid: invalid(),
    name: props.name,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      // The list keeps this far from the window's edges.
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = createMemo(() => select.connect(service, normalizeProps));
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  // Zag's key handlers read whether a search by typing is under way when the field renders,
  // and a search ends on a timer, which renders nothing: long after a search, Space would
  // still search for a space instead of opening the list or choosing. A handler taken from
  // the machine when the key comes reads it then.
  const current = () => select.connect(service, normalizeProps);
  let hidden: HTMLSelectElement | undefined;
  // Once, when the select is on the page and so in its form.
  createEffect(
    () => undefined,
    () => keepSubmittedAfterReset(hidden, () => current().value),
  );
  // A span: the field is a button, which a <label> cannot point at. A press on it still
  // focuses the field.
  const labelProps = createMemo(() => {
    const { for: _, ...rest } = api().getLabelProps() as JSX.LabelHTMLAttributes<HTMLElement>;
    return rest as JSX.HTMLAttributes<HTMLSpanElement>;
  });
  // A button that opens a list box, rather than Zag's combobox: named by the chosen option and
  // then the label, and described by the help or the error. The error is said there, so the
  // button itself does not claim to be invalid or required.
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
      // Home and End leave a closed field to the page; Zag would choose the first or the last
      // option.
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
    ".acme-select__item",
  );
  const sections = createMemo(() => optionSections(rows.items(), rows.start(), virtual()));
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
            : ".acme-select__item:not([data-disabled])",
          (value) => api().setHighlightedValue(value),
        );
        (current().getContentProps().onKeyDown as KeyHandler | undefined)?.(event);
      },
    },
  );
  return (
    <div {...root} class={classes("acme-select", props.class)}>
      <span {...labelProps()} class="acme-select__label">
        {props.label}
      </span>
      <div class="acme-select__control">
        <button
          {...triggerProps()}
          aria-labelledby={`${valueId} ${labelProps().id}`}
          aria-describedby={invalid() ? errorId : props.description ? descriptionId : undefined}
          class="acme-select__trigger"
        >
          {/* The chosen option's label alone: the list's rows also hold a description and a
              check, which do not belong in the field. */}
          <span {...api().getValueTextProps()} id={valueId} class="acme-select__value">
            {(multiple() ? selectedLabels(options(), values.value()) : api().valueAsString) ||
              props.placeholder}
          </span>
          <Icon icon={chevronsUpDown} size="sm" class="text-acme-field-placeholder" />
        </button>
        <Show
          when={
            props.clearable &&
            !props.disabled &&
            (multiple() ? values.value().length > 0 : value.value() !== undefined)
          }
        >
          <button
            type="button"
            id={`${id}-clear`}
            aria-label={labels().clear}
            aria-labelledby={`${id}-clear ${labelProps().id}`}
            onClick={(event) => {
              if (multiple()) values.set([]);
              else value.set(undefined);
              props.onClear?.();
              focusClearedField(event.currentTarget);
            }}
            class="acme-select__clear"
          >
            <Icon icon={circleX} size="sm" />
          </button>
        </Show>
      </div>
      {/* One line under the box: the help, or the error in its place. The error stays mounted as
          a live region so assistive technology announces it when it appears. */}
      <div class="acme-select__footer">
        <Show when={!invalid() && props.description}>
          <span id={descriptionId} class="acme-select__description">
            {props.description}
          </span>
        </Show>
        <span id={errorId} class="acme-select__error" aria-live="polite">
          {props.error}
        </span>
      </div>
      {/* What a form submits; in a select of one, the first option stands for no choice. A list
          of very many options is taken out of the page's layout, where the browser would
          measure every option to size a field nobody sees: it is submitted and reset all the
          same, and only the browser's autofill passes it by. */}
      <select
        {...api().getHiddenSelectProps()}
        ref={(element) => (hidden = element)}
        hidden={virtual() || undefined}
      >
        <Show when={!multiple()}>
          {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- Zag's props hide the select from assistive technology, which uses the trigger */}
          <option value="" />
        </Show>
        <For each={hiddenOptions()}>
          {(option) => <option value={option.value}>{option.label}</option>}
        </For>
      </select>
      <Show when={present()}>
        <Portal>
          <Show when={api().open}>
            {/* Takes a press outside, which then only closes the list. The focus stays in the
              list until the list hands it back to the field. */}
            {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- not a control: the handler only keeps the focus where it is */}
            <div
              class="acme-select__underlay"
              style={underlayLayerStyle(api().getPositionerProps().style)}
              onMouseDown={(event) => event.preventDefault()}
            />
          </Show>
          <div
            ref={(element) => (positioner = element)}
            {...api().getPositionerProps()}
            class="acme-select__positioner"
          >
            {/* Shown until its exit animation ends; Zag would hide it as it closes. */}
            <div
              {...content}
              ref={(element) => (surface = element)}
              hidden={false}
              class="acme-select__content"
            >
              <div {...api().getListProps()} style={rows.style()} class="acme-select__list">
                <For each={sections()} keyed={(section) => section.key}>
                  {(section) => (
                    <div
                      role={section().label === undefined ? "presentation" : "group"}
                      aria-labelledby={
                        section().label === undefined ? undefined : optionGroupId(id, section())
                      }
                      class="acme-select__group"
                    >
                      <Show when={section().label !== undefined}>
                        <div id={optionGroupId(id, section())} class="acme-select__group-label">
                          {section().label}
                        </div>
                      </Show>
                      <For each={section().rows} keyed={(row) => row.option}>
                        {(row) => {
                          // One row for one option, whatever else the list draws.
                          const option = untrack(row).option;
                          const index = () => row().index;
                          const ids = () => selectOptionIds(id, index());
                          const itemProps = createItemProps(() =>
                            api().getItemProps({ item: option }),
                          );
                          const textProps = createItemProps(() =>
                            api().getItemTextProps({ item: option }),
                          );
                          const selected = createMemo(
                            () => api().getItemState({ item: option }).selected,
                          );
                          return (
                            // Named by its label alone, as the field shows it; the help line describes it.
                            <div
                              {...itemProps()}
                              aria-labelledby={ids().label}
                              aria-describedby={option.description ? ids().description : undefined}
                              aria-posinset={rows.count() === undefined ? undefined : index() + 1}
                              aria-setsize={rows.count()}
                              class="acme-select__item"
                            >
                              <span class="acme-select__item-words">
                                <span
                                  {...textProps()}
                                  id={ids().label}
                                  class="acme-select__item-label"
                                >
                                  {option.label}
                                </span>
                                <Show when={option.description}>
                                  <span
                                    id={ids().description}
                                    class="acme-select__item-description"
                                  >
                                    {option.description}
                                  </span>
                                </Show>
                              </span>
                              {/* Unnamed, unlike a Menu's: the option itself reports that it is selected. */}
                              <Show when={selected()}>
                                <Icon icon={check} size="sm" />
                              </Show>
                            </div>
                          );
                        }}
                      </For>
                    </div>
                  )}
                </For>
              </div>
            </div>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
