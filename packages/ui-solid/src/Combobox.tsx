import { space } from "@acme/tokens";
import { check, chevronsUpDown, circleX, x } from "@acme/tokens/icons";
import {
  asksToCreate,
  COMBOBOX_PARTS as PARTS,
  type ComboboxBaseProps,
  classes,
  comboboxOrderedValues,
  comboboxRemoveTagLabel,
  comboboxSelectedOptions,
  createOptionScroller,
  isControlled,
  isVirtual,
  onFormReset,
  readCssPx,
  type SelectOption,
  selectOptionIds,
  shouldRemoveLastComboboxTag,
  syncComboboxInput,
  comboboxKnownOptions,
  comboboxOptions,
  createQueryTeller,
  focusClearedField,
  isCreateOption,
  keepChosenLabel,
  optionGroupId,
  optionGroupProps,
  optionLines,
  optionSections,
  revealOptionLine,
  revealRow,
  withCreateOption,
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
    /** Called when the person takes the choice away with the control of `clearable`. */
    onClear?: () => void;
    /** Called with what is in the field each time the person types, and with "" as the list closes. */
    onQueryChange?: (query: string) => void;
    /**
     * Called with what was typed when the person chooses to create an option of it. With it, a
     * row after the matches offers that while no option has that name. The app adds the option
     * and chooses it.
     */
    onCreate?: (name: string) => void;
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
  const filter = () => props.filter ?? true;
  // What the chosen options were, for an app that lists only the answers to a search.
  const known = new Map<string, SelectOption<Value>>();
  const all = createMemo(() => {
    const own = value.value();
    const chosen = multiple() ? values.value() : own === undefined ? [] : [own];
    return comboboxKnownOptions(props.options, chosen, known, filter());
  });
  const ordered = createMemo(() =>
    multiple() ? comboboxOrderedValues(all(), values.value()) : [],
  );
  const selectedTags = createMemo(() =>
    multiple() ? comboboxSelectedOptions(all(), ordered()) : [],
  );
  const chosenLabel = () =>
    multiple() ? "" : (all().find((option) => option.value === value.value())?.label ?? "");
  // What the person typed, which narrows the list. Choosing an option puts its label in the
  // field without narrowing it, so the list opens on every option again.
  const [query, setOwnQuery] = createSignal("");
  const tellQuery = createQueryTeller();
  // What was typed last, which stays as the list closes: that comes before the machine says what
  // was chosen.
  let typed = "";
  const setQuery = (next: string) => {
    setOwnQuery(next);
    tellQuery(next, props.onQueryChange);
  };
  const listed = createMemo(() => comboboxOptions(props.options, query(), filter()));
  // Not while the options are on their way: the one that is typed may be among them.
  const creates = () => props.onCreate !== undefined && !props.loading;
  const shown = createMemo(() =>
    creates()
      ? withCreateOption(listed(), filter() ? [] : all(), query(), labels().createOption)
      : listed(),
  );
  const lines = createMemo(() => optionLines(shown()));
  const collection = createMemo(() =>
    combobox.collection<SelectOption<Value>>({
      items: shown(),
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
      isItemDisabled: (option) => option.disabled === true,
    }),
  );
  const scroller = createOptionScroller();
  // By all the options, not the ones that match: the list is drawn one way however far what
  // the person typed has narrowed it.
  const virtual = createMemo(() => isVirtual(props.options));
  // It chooses nothing: the app does, once it has the option. The machine puts the row's own words
  // in the field after this, so what the field has then is put back a moment later.
  const create = () => {
    props.onCreate?.(typed.trim());
    setQuery("");
    queueMicrotask(() => {
      const label = untrack(chosenLabel);
      combobox.connect(service, normalizeProps).setInputValue(label, "script");
    });
  };
  const service = useMachine(combobox.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    collection: collection(),
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual()
      ? (details: combobox.ScrollToIndexDetails) => revealOptionLine(scroller, lines(), details)
      : revealRow,
    multiple: multiple(),
    closeOnSelect: !multiple(),
    value: multiple()
      ? [...ordered()]
      : value.value() === undefined
        ? []
        : [value.value() as Value],
    onValueChange: (details: combobox.ValueChangeDetails<SelectOption<Value>>) => {
      if (asksToCreate(details.value)) {
        create();
        return;
      }
      for (const item of details.items) known.set(item.value, item);
      if (multiple()) {
        const chosen = details.value as Value[];
        values.set(
          comboboxOrderedValues(
            comboboxKnownOptions(props.options, chosen, known, filter()),
            chosen,
          ),
        );
        setQuery("");
        return;
      }
      const next = details.value[0];
      if (next !== undefined) value.set(next as Value);
    },
    onInputValueChange: (details: combobox.InputValueChangeDetails) => {
      if (details.reason !== "input-change") return;
      typed = details.inputValue;
      setQuery(details.inputValue);
    },
    onOpenChange: (details: combobox.OpenChangeDetails) => {
      if (!details.open) setQuery("");
    },
    // The first match is highlighted as the person types, so Enter chooses it.
    autoHighlight: true,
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
        syncComboboxInput(element, untrack(chosenLabel));
        if (isMultiple) combobox.connect(service, normalizeProps).setInputValue("", "script");
      }
    }),
  );
  createEffect(
    () => [filter(), api().open, api().inputValue, chosenLabel()] as const,
    ([own, , , label]) => {
      if (!own) keepChosenLabel(api(), label);
    },
  );
  let content: HTMLDivElement | undefined;
  const rows = createVirtualRows(
    scroller,
    virtual,
    lines,
    () => api().open,
    () => content,
    `.${PARTS.groupLabel}, .${PARTS.item}`,
  );
  const sections = createMemo(() => optionSections(rows.items(), isCreateOption));
  // Zag puts the chosen label back only when the list closes by a press outside; after Escape,
  // text that names no option would stay in a field that has left it.
  const input = mergeProps(() => api().getInputProps(), {
    onBlur: () => {
      const chosen = chosenLabel();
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
        <Show
          when={
            props.clearable &&
            !props.disabled &&
            (multiple() ? ordered().length > 0 : value.value() !== undefined)
          }
        >
          <button
            type="button"
            id={`${id}-clear`}
            aria-label={labels().clear}
            aria-labelledby={`${id}-clear ${api().getLabelProps().id}`}
            onClick={(event) => {
              if (multiple()) values.set([]);
              else value.set(undefined);
              setQuery("");
              props.onClear?.();
              api().setInputValue("", "script");
              focusClearedField(event.currentTarget);
            }}
            class={PARTS.clear}
          >
            <Icon icon={circleX} size="sm" />
          </button>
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
              {shown().length > 0
                ? ""
                : props.loading
                  ? labels().stateLoading
                  : (props.emptyLabel ?? labels().noMatches)}
            </div>
            <div
              {...api().getListProps()}
              aria-multiselectable={multiple() ? "true" : undefined}
              aria-busy={props.loading ? "true" : undefined}
              hidden={shown().length === 0}
              data-virtual={virtual() ? "" : undefined}
              style={rows.style()}
              class={PARTS.list}
            >
              <Show when={api().open}>
                <For each={sections()} keyed={(section) => section.key}>
                  {(section) => (
                    <div {...optionGroupProps(id, section())} class={PARTS.group}>
                      <Show when={section().named !== undefined}>
                        <div
                          id={optionGroupId(id, section().named ?? 0)}
                          data-row="heading"
                          class={PARTS.groupLabel}
                        >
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
                            <div
                              {...itemProps()}
                              aria-labelledby={ids().label}
                              aria-describedby={option.description ? ids().description : undefined}
                              aria-posinset={virtual() ? index() + 1 : undefined}
                              aria-setsize={virtual() ? shown().length : undefined}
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
                    </div>
                  )}
                </For>
              </Show>
            </div>
          </div>
        </div>
      </Portal>
    </div>
  );
}
