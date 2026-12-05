import { space } from "@acme/tokens";
import {
  COMBOBOX_PARTS as PARTS,
  type ComboboxBaseProps,
  classes,
  isControlled,
  keepMatchedHighlight,
  matchOptions,
  readCssPx,
  rootAttributes,
  type SelectOption,
  sameRowProps,
  selectOptionIds,
} from "@acme/ui-core";
import * as combobox from "@zag-js/combobox";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/react";
import {
  type HTMLAttributes,
  memo,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useControllable, useFormReset } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import type { RootProps } from "./root.ts";

/** `className` and `style` are for the field, not for the list that opens from it. */
export type ComboboxProps<Value extends string = string> = ComboboxBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
  };

/**
 * A field for choosing one option from a list by typing part of its name. Closed, it looks like
 * a TextField with the chevrons of a Select; as the person types, the options whose label holds
 * what was typed open under it, those that start with it first, and the first is highlighted,
 * so Enter chooses it. Choosing an option calls `onChange`, puts its label in the field and
 * closes the list. Only an option can be chosen: text that names none goes back to the chosen
 * option's label when the field is left.
 *
 * The field is a combo box that says it controls a list box, whether the list is open and which
 * option is highlighted, and the focus stays in it while the arrow keys move the highlight. When
 * nothing matches, the list says so (`noMatches` from the closest Labels). Without `value` it
 * keeps its own choice, from `defaultValue`.
 */
export function Combobox<Value extends string = string>(props: ComboboxProps<Value>) {
  const {
    label,
    options,
    value: given,
    defaultValue,
    onChange,
    placeholder,
    description,
    error,
    name,
    disabled = false,
    emptyLabel,
    className,
    style,
  } = props;
  const labels = useLabels();
  const controlled = isControlled(props, "value");
  const [value, setValue, reset] = useControllable<Value | undefined>(
    controlled,
    given,
    defaultValue,
    (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const rootRef = useRef<HTMLDivElement>(null);
  useFormReset(rootRef, controlled, reset);
  // What the person typed, which narrows the list. Choosing an option puts its label in the
  // field without narrowing it, so the list opens on every option again.
  const [query, setQuery] = useState("");
  const shown = useMemo(() => matchOptions(options, query), [options, query]);
  const collection = useMemo(
    () =>
      combobox.collection<SelectOption<Value>>({
        items: shown,
        itemToValue: (option) => option.value,
        itemToString: (option) => option.label,
      }),
    [shown],
  );
  const id = useId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = error !== undefined;
  const service = useMachine(combobox.machine, {
    id,
    collection,
    value: value === undefined ? [] : [value],
    onValueChange: (details) => {
      const next = details.value[0];
      if (next !== undefined) setValue(next as Value);
    },
    onInputValueChange: (details) => {
      if (details.reason === "input-change") setQuery(details.inputValue);
    },
    onOpenChange: (details) => {
      if (!details.open) setQuery("");
    },
    // The first match is highlighted as the person types, so Enter chooses it.
    inputBehavior: "autohighlight",
    selectionBehavior: "replace",
    openOnClick: true,
    disabled,
    invalid,
    placeholder,
    positioning: {
      placement: "bottom-start",
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  });
  const api = combobox.connect(service, normalizeProps);
  useLayoutEffect(() => keepMatchedHighlight(api, shown), [api, shown]);
  // Zag puts the chosen label back only when the list closes by a press outside; after Escape,
  // text that names no option would stay in a field that has left it.
  const chosenLabel = options.find((option) => option.value === value)?.label ?? "";
  const input = mergeProps(api.getInputProps(), {
    onBlur: () => {
      const now = combobox.connect(service, normalizeProps);
      if (now.inputValue !== chosenLabel) now.setInputValue(chosenLabel, "script");
    },
  });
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
        <input
          {...input}
          aria-describedby={invalid ? errorId : description ? descriptionId : undefined}
          className={PARTS.input}
        />
        <Icon name="chevrons-up-down" size="sm" className={PARTS.icon} />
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
      {/* What a form submits: the option's value, where the field holds its label. */}
      {name !== undefined && <input type="hidden" name={name} value={value ?? ""} />}
      <Portal>
        <div {...api.getPositionerProps()} className={PARTS.positioner}>
          {/* Zag hides it while closed. It goes at once, with no animation out: it comes and
              goes as the person types. */}
          <div {...api.getContentProps()} className={PARTS.content}>
            {/* Keep the live region mounted so screen readers announce "No matches" when the
                filter empties, and keep the listbox mounted so aria-controls never dangles. */}
            <div {...api.getEmptyProps()} className={shown.length === 0 ? PARTS.empty : "sr-only"}>
              {shown.length === 0 ? (emptyLabel ?? labels.noMatches) : ""}
            </div>
            <div {...api.getListProps()} hidden={shown.length === 0} className={PARTS.list}>
              {shown.map((option, index) => {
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
                  />
                );
              })}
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
};

/** One option of the list, drawn again only when what it shows changes (`sameRowProps`). */
const ComboboxRow = memo((props: ComboboxRowProps) => {
  const { option, labelId, descriptionId, itemProps, textProps, selected } = props;
  return (
    <div
      {...itemProps}
      aria-labelledby={labelId}
      aria-describedby={option.description ? descriptionId : undefined}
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
      {selected && <Icon name="check" size="sm" />}
    </div>
  );
}, sameRowProps);
