import { space } from "@acme/tokens";
import {
  COMBOBOX_PARTS as PARTS,
  type ComboboxBaseProps,
  classes,
  isControlled,
  keepMatchedHighlight,
  matchOptions,
  readCssPx,
  type SelectOption,
  selectOptionIds,
} from "@acme/ui-core";
import * as combobox from "@zag-js/combobox";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/solid";
import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { createControllable, resetWithForm } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { useLabels } from "./Labels.tsx";
import { Portal } from "./portal.tsx";
import { type RootProps, rootAttributes, withStyle } from "./root.ts";
import { createItemProps } from "./rows.ts";

export type ComboboxProps<Value extends string = string> = ComboboxBaseProps<Value> &
  RootProps & {
    onChange?: (value: Value) => void;
  };

/**
 * A field for choosing one option from a list by typing part of its name. As the person types,
 * the options whose label holds what was typed open under it, those that start with it first,
 * and the first is highlighted, so Enter chooses it. Choosing an option calls `onChange`, puts
 * its label in the field and closes the list. Text that names no option goes back to the chosen
 * option's label when the field is left. When nothing matches, the list says so.
 *
 * Without `value` it keeps its own choice, from `defaultValue`. Given `value`, even as
 * `undefined`, it shows that.
 */
export function Combobox<Value extends string = string>(props: ComboboxProps<Value>) {
  const id = createUniqueId();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const labels = useLabels();
  const invalid = () => props.error !== undefined;
  const controlled = () => isControlled(props, "value");
  const value = createControllable<Value | undefined>({
    controlled,
    value: () => props.value,
    defaultValue: () => props.defaultValue,
    onChange: (next) => {
      if (next !== undefined) props.onChange?.(next);
    },
  });
  let element: HTMLDivElement | undefined;
  resetWithForm(() => element, controlled, value.reset);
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
  const service = useMachine(combobox.machine, () => ({
    id,
    // The app's id goes on the root, where Zag looks for it by this one.
    ids: { root: props.id },
    collection: collection(),
    value: value.value() === undefined ? [] : [value.value() as Value],
    onValueChange: (details: combobox.ValueChangeDetails<SelectOption<Value>>) => {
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
    selectionBehavior: "replace" as const,
    openOnClick: true,
    disabled: props.disabled,
    invalid: invalid(),
    placeholder: props.placeholder,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = createMemo(() => combobox.connect(service, normalizeProps));
  createEffect(
    () => [api().open, api().highlightedValue, shown()] as const,
    () => keepMatchedHighlight(api(), shown()),
  );
  // Zag puts the chosen label back only when the list closes by a press outside; after Escape,
  // text that names no option would stay in a field that has left it.
  const input = mergeProps(() => api().getInputProps(), {
    onBlur: () => {
      const chosen = props.options.find((option) => option.value === value.value())?.label ?? "";
      const now = combobox.connect(service, normalizeProps);
      if (now.inputValue !== chosen) now.setInputValue(chosen, "script");
    },
  });
  const root = withStyle(
    () => api().getRootProps(),
    () => props.style,
    rootAttributes(props),
  );
  return (
    <div {...root} ref={(node) => (element = node)} class={classes("acme-combobox", props.class)}>
      <label {...api().getLabelProps()} class={PARTS.label}>
        {props.label}
      </label>
      <div {...api().getControlProps()} class={PARTS.control}>
        <input
          {...input}
          aria-describedby={invalid() ? errorId : props.description ? descriptionId : undefined}
          class={PARTS.input}
        />
        <Icon name="chevrons-up-down" size="sm" class={PARTS.icon} />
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
      {/* What a form submits: the option's value, where the field holds its label. */}
      <Show when={props.name !== undefined}>
        <input type="hidden" name={props.name} value={value.value() ?? ""} />
      </Show>
      <Portal>
        <div {...api().getPositionerProps()} class={PARTS.positioner}>
          {/* Zag hides it while closed. It goes at once, with no animation out: it comes and
              goes as the person types. */}
          <div {...api().getContentProps()} class={PARTS.content}>
            {/* Keep the live region mounted so screen readers announce "No matches" when the
                filter empties, and keep the listbox mounted so aria-controls never dangles. */}
            <div {...api().getEmptyProps()} class={shown().length === 0 ? PARTS.empty : "sr-only"}>
              {shown().length === 0 ? (props.emptyLabel ?? labels().noMatches) : ""}
            </div>
            <div {...api().getListProps()} hidden={shown().length === 0} class={PARTS.list}>
              <For each={shown()}>
                {(option, index) => {
                  const ids = () => selectOptionIds(id, index());
                  const itemProps = createItemProps(() => api().getItemProps({ item: option }));
                  const textProps = createItemProps(() => api().getItemTextProps({ item: option }));
                  const selected = createMemo(() => api().getItemState({ item: option }).selected);
                  return (
                    <div
                      {...itemProps()}
                      aria-labelledby={ids().label}
                      aria-describedby={option.description ? ids().description : undefined}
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
                        <Icon name="check" size="sm" />
                      </Show>
                    </div>
                  );
                }}
              </For>
            </div>
          </div>
        </div>
      </Portal>
    </div>
  );
}
