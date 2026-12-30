import { space } from "@acme/tokens";
import { check, chevronsUpDown, circleX, x } from "@acme/tokens/icons";
import {
  COMBOBOX_PARTS as PARTS,
  type ComboboxBaseProps,
  asksToCreate,
  classes,
  comboboxKnownOptions,
  comboboxOptions,
  comboboxOrderedValues,
  comboboxRemoveTagLabel,
  comboboxSelectedOptions,
  createQueryTeller,
  createOptionScroller,
  focusClearedField,
  isCreateOption,
  isControlled,
  isVirtual,
  keepChosenLabel,
  onFormReset,
  optionGroupId,
  optionGroupProps,
  optionLines,
  optionSections,
  readCssPx,
  rootAttributes,
  type SelectOption,
  sameRowProps,
  selectOptionIds,
  shouldRemoveLastComboboxTag,
  syncComboboxInput,
  revealOptionLine,
  revealRow,
  withCreateOption,
} from "@acme/ui-core";
import * as combobox from "@zag-js/combobox";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  memo,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useControllable } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import type { RootProps } from "./root.ts";
import { useVirtualRows } from "./virtual-rows.ts";

/** `className` and `style` are for the field, not for the list that opens from it. */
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
 *
 * With very many options (`VIRTUAL_ROWS_FROM`) the list draws only the rows in view, and each
 * row says where it is among the ones that match.
 */
export function Combobox<Value extends string = string>(props: ComboboxProps<Value>) {
  const {
    label,
    options,
    value: given,
    defaultValue,
    onChange,
    multiple = false,
    values: givenValues,
    defaultValues,
    onValuesChange,
    placeholder,
    description,
    error,
    name,
    disabled = false,
    emptyLabel,
    clearable = false,
    onClear,
    filter = true,
    loading = false,
    onQueryChange,
    onCreate,
    className,
    style,
  } = props;
  const labels = useLabels();
  const singleControlled = isControlled(props, "value");
  const multiControlled = isControlled(props, "values");
  const [value, setValue, resetSingle] = useControllable<Value | undefined>(
    singleControlled,
    given,
    defaultValue,
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const [values, setValues, resetMulti] = useControllable<readonly Value[]>(
    multiControlled,
    givenValues ?? [],
    defaultValues ?? [],
    (next) => onValuesChange?.([...next]),
  );
  const rootRef = useRef<HTMLDivElement>(null);
  // What the chosen options were, for an app that lists only the answers to a search.
  const [known] = useState(() => new Map<string, SelectOption<Value>>());
  const all = useMemo(
    () =>
      comboboxKnownOptions(
        options,
        multiple ? values : value === undefined ? [] : [value],
        known,
        filter,
      ),
    [options, multiple, values, value, known, filter],
  );
  const ordered = useMemo(
    () => (multiple ? comboboxOrderedValues(all, values) : []),
    [multiple, all, values],
  );
  const selectedTags = useMemo(
    () => (multiple ? comboboxSelectedOptions(all, ordered) : []),
    [multiple, all, ordered],
  );
  // What the person typed, which narrows the list. Choosing an option puts its label in the
  // field without narrowing it, so the list opens on every option again.
  const [query, setOwnQuery] = useState("");
  const [tellQuery] = useState(createQueryTeller);
  // What was typed last, which stays as the list closes: that comes before the machine says what
  // was chosen.
  const typedRef = useRef("");
  const setQuery = (next: string) => {
    setOwnQuery(next);
    tellQuery(next, onQueryChange);
  };
  const listed = useMemo(() => comboboxOptions(options, query, filter), [options, query, filter]);
  // Not while the options are on their way: the one that is typed may be among them.
  const creates = onCreate !== undefined && !loading;
  const shown = useMemo(
    () =>
      creates ? withCreateOption(listed, filter ? [] : all, query, labels.createOption) : listed,
    [creates, listed, filter, all, query, labels.createOption],
  );
  const lines = useMemo(() => optionLines(shown), [shown]);
  const collection = useMemo(
    () =>
      combobox.collection<SelectOption<Value>>({
        items: shown,
        itemToValue: (option) => option.value,
        itemToString: (option) => option.label,
        isItemDisabled: (option) => option.disabled === true,
      }),
    [shown],
  );
  const id = useId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = error !== undefined;
  const [scroller] = useState(createOptionScroller);
  // By all the options, not the ones that match: the list is drawn one way however far what
  // the person typed has narrowed it.
  const virtual = isVirtual(options);
  const service = useMachine(combobox.machine, {
    id,
    collection,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual ? (details) => revealOptionLine(scroller, lines, details) : revealRow,
    multiple,
    closeOnSelect: !multiple,
    value: multiple ? [...ordered] : value === undefined ? [] : [value],
    onValueChange: (details) => {
      if (asksToCreate(details.value)) {
        create();
        return;
      }
      for (const item of details.items) known.set(item.value, item);
      if (multiple) {
        const chosen = details.value as Value[];
        setValues(
          comboboxOrderedValues(comboboxKnownOptions(options, chosen, known, filter), chosen),
        );
        setQuery("");
        return;
      }
      const next = details.value[0];
      if (next !== undefined) setValue(next as Value);
    },
    onInputValueChange: (details) => {
      if (details.reason !== "input-change") return;
      typedRef.current = details.inputValue;
      setQuery(details.inputValue);
    },
    onOpenChange: (details) => {
      if (!details.open) setQuery("");
    },
    // The first match is highlighted as the person types, so Enter chooses it.
    autoHighlight: true,
    selectionBehavior: multiple ? "clear" : "replace",
    openOnClick: true,
    disabled,
    invalid,
    placeholder: multiple && selectedTags.length > 0 ? undefined : placeholder,
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  });
  const api = combobox.connect(service, normalizeProps);
  const contentRef = useRef<HTMLDivElement>(null);
  const rows = useVirtualRows(
    scroller,
    virtual,
    lines,
    api.open,
    () => contentRef.current,
    `.${PARTS.groupLabel}, .${PARTS.item}`,
  );
  // Zag puts the chosen label back only when the list closes by a press outside; after Escape,
  // text that names no option would stay in a field that has left it.
  const chosenLabel = multiple ? "" : (all.find((option) => option.value === value)?.label ?? "");
  useLayoutEffect(() => {
    if (!filter) keepChosenLabel(api, chosenLabel);
  }, [api, chosenLabel, filter]);
  // It chooses nothing: the app does, once it has the option. The machine puts the row's own words
  // in the field after this, so what the field has then is put back a moment later.
  const create = () => {
    onCreate?.(typedRef.current.trim());
    setQuery("");
    queueMicrotask(() => {
      const label = resetLatestRef.current.chosenLabel;
      combobox.connect(service, normalizeProps).setInputValue(label, "script");
    });
  };
  const resetLatestRef = useRef({
    controlled: multiple ? multiControlled : singleControlled,
    multiple,
    reset: multiple ? resetMulti : resetSingle,
    chosenLabel,
    setQuery,
  });
  useLayoutEffect(() => {
    resetLatestRef.current = {
      controlled: multiple ? multiControlled : singleControlled,
      multiple,
      reset: multiple ? resetMulti : resetSingle,
      chosenLabel,
      setQuery,
    };
  });
  useEffect(
    () =>
      onFormReset(rootRef.current, () => {
        const latest = resetLatestRef.current;
        latest.setQuery("");
        if (!latest.controlled) {
          latest.reset();
          if (latest.multiple) {
            combobox.connect(service, normalizeProps).setInputValue("", "script");
          }
        } else {
          syncComboboxInput(rootRef.current, latest.chosenLabel);
          if (latest.multiple) {
            combobox.connect(service, normalizeProps).setInputValue("", "script");
          }
        }
      }),
    [service],
  );
  const input = mergeProps(api.getInputProps(), {
    onBlur: () => {
      const now = combobox.connect(service, normalizeProps);
      if (now.inputValue !== chosenLabel) now.setInputValue(chosenLabel, "script");
      if (multiple) setQuery("");
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (
        multiple &&
        !disabled &&
        shouldRemoveLastComboboxTag(event) &&
        event.currentTarget.value === "" &&
        ordered.length > 0
      ) {
        setValues(ordered.slice(0, -1));
      }
    },
  });
  const inputElement = (
    <input
      {...input}
      aria-describedby={invalid ? errorId : description ? descriptionId : undefined}
      className={PARTS.input}
    />
  );

  return (
    <div
      {...mergeProps(api.getRootProps(), {
        ...rootAttributes(props),
        className: classes("acme-combobox", className),
        style,
      })}
      ref={rootRef}
    >
      <label {...api.getLabelProps()} className={PARTS.label}>
        {label}
      </label>
      <div {...api.getControlProps()} className={PARTS.control}>
        {multiple ? (
          <div className={PARTS.tags}>
            {selectedTags.map((option) => (
              <span key={option.value} className={PARTS.tag}>
                <span className={PARTS.tagLabel}>{option.label}</span>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={comboboxRemoveTagLabel(labels, option.label)}
                  onClick={() => {
                    setValues(ordered.filter((item) => item !== option.value));
                    rootRef.current
                      ?.querySelector<HTMLInputElement>("input.acme-combobox__input")
                      ?.focus();
                  }}
                  className={PARTS.tagRemove}
                >
                  <Icon icon={x} size="xs" />
                </button>
              </span>
            ))}
            {inputElement}
          </div>
        ) : (
          inputElement
        )}
        {clearable && !disabled && (multiple ? ordered.length > 0 : value !== undefined) && (
          <button
            type="button"
            id={`${id}-clear`}
            aria-label={labels.clear}
            aria-labelledby={`${id}-clear ${api.getLabelProps().id}`}
            onClick={(event) => {
              if (multiple) setValues([]);
              else setValue(undefined);
              setQuery("");
              onClear?.();
              api.setInputValue("", "script");
              focusClearedField(event.currentTarget);
            }}
            className={PARTS.clear}
          >
            <Icon icon={circleX} size="sm" />
          </button>
        )}
        <Icon icon={chevronsUpDown} size="sm" className={PARTS.icon} />
      </div>
      <div className={PARTS.footer}>
        {!invalid && description && (
          <span id={descriptionId} className={PARTS.description}>
            {description}
          </span>
        )}
        <span id={errorId} className={PARTS.error} aria-live="polite">
          {error}
        </span>
      </div>
      {/* What a form submits: the option's value(s), where the field holds labels. */}
      {name !== undefined &&
        (multiple ? (
          ordered.map((item) => (
            <input key={item} type="hidden" name={name} value={item} disabled={disabled} />
          ))
        ) : (
          <input type="hidden" name={name} value={value ?? ""} disabled={disabled} />
        ))}
      <Portal>
        <div {...api.getPositionerProps()} className={PARTS.positioner}>
          {/* Zag hides it while closed. It goes at once, with no animation out: it comes and
              goes as the person types. */}
          <div {...api.getContentProps()} ref={contentRef} className={PARTS.content}>
            {/* Keep the live region mounted so screen readers announce "No matches" when the
                filter empties, and keep the listbox mounted so aria-controls never dangles. */}
            <div {...api.getEmptyProps()} className={shown.length === 0 ? PARTS.empty : "sr-only"}>
              {shown.length > 0
                ? ""
                : loading
                  ? labels.stateLoading
                  : (emptyLabel ?? labels.noMatches)}
            </div>
            <div
              {...api.getListProps()}
              aria-multiselectable={multiple || undefined}
              aria-busy={loading || undefined}
              hidden={shown.length === 0}
              data-virtual={virtual ? "" : undefined}
              style={rows.style}
              className={PARTS.list}
            >
              {api.open &&
                optionSections(rows.items, isCreateOption).map((section) => (
                  <div key={section.key} {...optionGroupProps(id, section)} className={PARTS.group}>
                    {section.named !== undefined && (
                      <div
                        id={optionGroupId(id, section.named)}
                        data-row="heading"
                        className={PARTS.groupLabel}
                      >
                        {section.label}
                      </div>
                    )}
                    {section.rows.map(({ option, index }) => {
                      const ids = selectOptionIds(id, index);
                      return (
                        <ComboboxRow
                          key={option.value}
                          option={option}
                          labelId={ids.label}
                          descriptionId={ids.description}
                          itemProps={api.getItemProps({ item: option })}
                          textProps={api.getItemTextProps({ item: option })}
                          selected={api.getItemState({ item: option }).selected}
                          position={virtual ? index + 1 : undefined}
                          count={virtual ? shown.length : undefined}
                        />
                      );
                    })}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </Portal>
    </div>
  );
}

type ComboboxRowProps = {
  option: SelectOption<string>;
  labelId: string;
  descriptionId: string;
  itemProps: HTMLAttributes<HTMLElement>;
  textProps: HTMLAttributes<HTMLElement>;
  selected: boolean;
  /** Where the option is among the ones that match, from 1, and how many, in a virtual list. */
  position: number | undefined;
  count: number | undefined;
};

/** One option of the list, drawn again only when what it shows changes (`sameRowProps`). */
const ComboboxRow = memo((props: ComboboxRowProps) => {
  const { option, labelId, descriptionId, itemProps, textProps, selected, position, count } = props;
  return (
    <div
      {...itemProps}
      aria-labelledby={labelId}
      aria-describedby={option.description ? descriptionId : undefined}
      aria-posinset={position}
      aria-setsize={count}
      className={PARTS.item}
    >
      <span className={PARTS.itemWords}>
        <span {...textProps} id={labelId} className={PARTS.itemLabel}>
          {option.label}
        </span>
        {option.description && (
          <span id={descriptionId} className={PARTS.itemDescription}>
            {option.description}
          </span>
        )}
      </span>
      {selected && <Icon icon={check} size="sm" />}
    </div>
  );
}, sameRowProps);
