import { space } from "@acme/tokens";
import { check, chevronsUpDown, x } from "@acme/tokens/icons";
import {
  COMBOBOX_PARTS as PARTS,
  type ComboboxBaseProps,
  classes,
  comboboxOrderedValues,
  comboboxRemoveTagLabel,
  comboboxSelectedOptions,
  createRowScroller,
  isControlled,
  isVirtual,
  keepMatchedHighlight,
  matchOptions,
  onFormReset,
  readCssPx,
  type SelectOption,
  selectOptionIds,
  shouldRemoveLastComboboxTag,
  syncComboboxInput,
} from "@acme/ui-core";
import * as combobox from "@zag-js/combobox";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from "solid-js";
import { createControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { createItemProps } from "./rows.ts";
import { createVirtualRows } from "./virtual-rows.ts";
import { withStyle } from "./zag-style.ts";

export type ComboboxProps<Value extends string = string> = ComboboxBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
    onValuesChange?: (values: Value[]) => void;
  };

/**
 * A field for choosing one option, or with `multiple` any number of options shown as removable
 * tags, from a list by typing part of its name.
 */
export function Combobox<Value extends string = string>(props: ComboboxProps<Value>) {
  const id = createUniqueId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const labels = useLabels();
  const invalid = () => props.error !== undefined;
  const multiple = () => props.multiple ?? false;
  const singleControlled = () => isControlled(props, "value");
  const multiControlled = () => isControlled(props, "values");
  const value = createControllable<Value | undefined>({
    controlled: singleControlled,
    value: () => props.value,
    defaultValue: () => props.defaultValue,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  const values = createControllable<readonly Value[]>({
    controlled: multiControlled,
    value: () => props.values ?? [],
    defaultValue: () => props.defaultValues ?? [],
    onChange: (next) => props.onValuesChange?.([...next]),
  });
  let element: HTMLDivElement | undefined;
  const ordered = createMemo(() =>
    multiple() ? comboboxOrderedValues(props.options, values.value()) : [],
  );
  const selectedTags = createMemo(() =>
    multiple() ? comboboxSelectedOptions(props.options, ordered()) : [],
  );
  // What the person typed, which narrows the list. Choosing an option puts its label in the
  // field without narrowing it, so the list opens on every option again.
  const [query, setQuery] = createSignal("");
  const shown = createMemo(() => matchOptions(props.options, query()));
  const collection = createMemo(() =>
    combobox.collection<SelectOption<Value>>({
      items: shown(),
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
    }),
  );
  const scroller = createRowScroller();
  // By all the options, not the ones that match: the list is drawn one way however far what
  // the person typed has narrowed it.
  const virtual = createMemo(() => isVirtual(props.options));
  const service = useMachine(combobox.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    collection: collection(),
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual() ? scroller.reveal : undefined,
    multiple: multiple(),
    closeOnSelect: !multiple(),
    value: multiple()
      ? [...ordered()]
      : value.value() === undefined
        ? []
        : [value.value() as Value],
    onValueChange: (details: combobox.ValueChangeDetails<SelectOption<Value>>) => {
      if (multiple()) {
        values.set(comboboxOrderedValues(props.options, details.value as Value[]));
        setQuery("");
        return;
      }
      const next = details.value[0];
      if (next !== undefined) value.set(next as Value);
    },
    onInputValueChange: (details: combobox.InputValueChangeDetails) => {
      if (details.reason === "input-change") setQuery(details.inputValue);
    },
    onOpenChange: (details: combobox.OpenChangeDetails) => {
      if (!details.open) setQuery("");
    },
    // The first match is highlighted as the person types, so Enter chooses it.
    inputBehavior: "autohighlight" as const,
    selectionBehavior: multiple() ? ("clear" as const) : ("replace" as const),
    openOnClick: true,
    disabled: props.disabled,
    invalid: invalid(),
    placeholder: multiple() && selectedTags().length > 0 ? undefined : props.placeholder,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = createMemo(() => combobox.connect(service, normalizeProps));
  const controlled = () => (multiple() ? multiControlled() : singleControlled());
  createEffect(controlled, () =>
    onFormReset(element, () => {
      const isMultiple = untrack(multiple);
      setQuery("");
      if (!untrack(controlled)) {
        if (isMultiple) {
          values.reset();
          combobox.connect(service, normalizeProps).setInputValue("", "script");
        } else {
          value.reset();
        }
      } else {
        const chosen = isMultiple
          ? ""
          : (props.options.find((option) => option.value === untrack(value.value))?.label ?? "");
        syncComboboxInput(element, chosen);
        if (isMultiple) combobox.connect(service, normalizeProps).setInputValue("", "script");
      }
    }),
  );
  createEffect(
    () => [api().open, api().highlightedValue, shown()] as const,
    () => keepMatchedHighlight(api(), shown()),
  );
  let content: HTMLDivElement | undefined;
  const rows = createVirtualRows(
    scroller,
    virtual,
    shown,
    () => api().open,
    () => content,
    `.${PARTS.item}`,
  );
  // Zag puts the chosen label back only when the list closes by a press outside; after Escape,
  // text that names no option would stay in a field that has left it.
  const input = mergeProps(() => api().getInputProps(), {
    onBlur: () => {
      const chosen = multiple()
        ? ""
        : (props.options.find((option) => option.value === value.value())?.label ?? "");
      const now = combobox.connect(service, normalizeProps);
      if (now.inputValue !== chosen) now.setInputValue(chosen, "script");
      if (multiple()) setQuery("");
    },
    onKeyDown: (event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
      if (
        multiple() &&
        !props.disabled &&
        shouldRemoveLastComboboxTag(event) &&
        event.currentTarget.value === "" &&
        ordered().length > 0
      ) {
        values.set(ordered().slice(0, -1));
      }
    },
  });
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  const renderInput = () => (
    <input
      {...input}
      aria-describedby={invalid() ? errorId : props.description ? descriptionId : undefined}
      class={PARTS.input}
    />
  );

  return (
    <div {...root} ref={(node) => (element = node)} class={classes("acme-combobox", props.class)}>
      <label {...api().getLabelProps()} class={PARTS.label}>
        {props.label}
      </label>
      <div {...api().getControlProps()} class={PARTS.control}>
        <Show when={multiple()} fallback={renderInput()}>
          <div class={PARTS.tags}>
            <For each={selectedTags()}>
              {(option) => (
                <span class={PARTS.tag}>
                  <span class={PARTS.tagLabel}>{option.label}</span>
                  <button
                    type="button"
                    disabled={props.disabled}
                    aria-label={comboboxRemoveTagLabel(labels(), option.label)}
                    onClick={() => {
                      values.set(ordered().filter((item) => item !== option.value));
                      element
                        ?.querySelector<HTMLInputElement>("input.acme-combobox__input")
                        ?.focus();
                    }}
                    class={PARTS.tagRemove}
                  >
                    <Icon icon={x} size="xs" />
                  </button>
                </span>
              )}
            </For>
            {renderInput()}
          </div>
        </Show>
        <Icon icon={chevronsUpDown} size="sm" class={PARTS.icon} />
      </div>
      <div class={PARTS.footer}>
        <Show when={!invalid() && props.description}>
          <span id={descriptionId} class={PARTS.description}>
            {props.description}
          </span>
        </Show>
        <span id={errorId} class={PARTS.error} aria-live="polite">
          {props.error}
        </span>
      </div>
      {/* What a form submits: the option's value(s), where the field holds labels. */}
      <Show when={props.name !== undefined}>
        <Show
          when={multiple()}
          fallback={
            <input
              type="hidden"
              name={props.name}
              value={value.value() ?? ""}
              disabled={props.disabled}
            />
          }
        >
          <For each={ordered()}>
            {(item) => (
              <input type="hidden" name={props.name} value={item} disabled={props.disabled} />
            )}
          </For>
        </Show>
      </Show>
      <Portal>
        <div {...api().getPositionerProps()} class={PARTS.positioner}>
          {/* Zag hides it while closed. It goes at once, with no animation out: it comes and
              goes as the person types. */}
          <div
            {...api().getContentProps()}
            ref={(element) => (content = element)}
            class={PARTS.content}
          >
            {/* Keep the live region mounted so screen readers announce "No matches" when the
                filter empties, and keep the listbox mounted so aria-controls never dangles. */}
            <div {...api().getEmptyProps()} class={shown().length === 0 ? PARTS.empty : "sr-only"}>
              {shown().length === 0 ? (props.emptyLabel ?? labels().noMatches) : ""}
            </div>
            <div
              {...api().getListProps()}
              aria-multiselectable={multiple() ? "true" : undefined}
              hidden={shown().length === 0}
              style={rows.style()}
              class={PARTS.list}
            >
              <Show when={api().open}>
                <For each={rows.items()}>
                  {(option, offset) => {
                    // Where the option is among the ones that match, of which the list may draw
                    // only some.
                    const index = () => rows.start() + offset();
                    const ids = () => selectOptionIds(id, index());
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
                        aria-labelledby={ids().label}
                        aria-describedby={option.description ? ids().description : undefined}
                        aria-posinset={rows.count() === undefined ? undefined : index() + 1}
                        aria-setsize={rows.count()}
                        class={PARTS.item}
                      >
                        <span class={PARTS.itemWords}>
                          <span {...textProps()} id={ids().label} class={PARTS.itemLabel}>
                            {option.label}
                          </span>
                          <Show when={option.description}>
                            <span id={ids().description} class={PARTS.itemDescription}>
                              {option.description}
                            </span>
                          </Show>
                        </span>
                        <Show when={selected()}>
                          <Icon icon={check} size="sm" />
                        </Show>
                      </div>
                    );
                  }}
                </For>
              </Show>
            </div>
          </div>
        </div>
      </Portal>
    </div>
  );
}
