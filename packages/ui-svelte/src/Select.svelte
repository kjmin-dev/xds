<!--
  @component
  A field for choosing one option from a list too long to show at once. Closed, it looks like a
  TextField; pressed, it opens the list under itself with a Menu's surface, as wide as the field.
  Choosing an option calls `onChange` and closes the list; a press outside or Escape closes it
  too.

  The field is a button that says it opens a list box and whether the list is open. In the list
  the arrow keys move, typing jumps to an option, and Enter chooses. The chosen option is
  selected for assistive technology and marked with a check. Without `value` it keeps its own
  choice, from `defaultValue`.

  With `multiple`, any number of options can be chosen: choosing one adds it or takes it away, the
  list stays open, and `onValuesChange` gets them all. The list box says that several can be
  chosen.
-->
<script module lang="ts">
  import type { SelectBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SelectOption } from "@acme/ui-core";

  export type SelectProps<Value extends string = string> = SelectBaseProps<Value> &
    RootProps & {
      onChange?: (value: Value) => void;
      /** Called with the chosen options of a select with `multiple`, in the options' order. */
      onValuesChange?: (values: Value[]) => void;
      /** Called when the person takes the choice away with the control of `clearable`. */
      onClear?: () => void;
    };
</script>

<script lang="ts" generics="Value extends string = string">
  import { space } from "@acme/tokens";
  import { check, chevronsUpDown, circleX } from "@acme/tokens/icons";
  import {
    classes,
    createItemPropsCache,
    createRowScroller,
    hiddenSelectOptions,
    isVirtual,
    keepListKeys,
    keepSubmittedAfterReset,
    orderedValues,
    pageRowValue,
    readCssPx,
    rootAttributes,
    type SelectOption,
    selectedLabels,
    selectOptionIds,
    underlayLayerStyle,
    VIRTUAL_ROW_PROPS_KEPT,
    focusClearedField,
    listedOptions,
    optionGroupId,
    optionSections,
  } from "@acme/ui-core";
  import * as select from "@zag-js/select";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import type { HTMLAttributes, HTMLLabelAttributes } from "svelte/elements";
  import { controllable } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import { modalPopover } from "./modal-popover.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createPresence } from "./presence.svelte.ts";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  type KeyHandler = (event: KeyboardEvent) => void;

  // `value` and `values` stay in the rest, where whether they are given at all can be asked.
  let {
    label,
    options: givenOptions,
    defaultValue,
    placeholder,
    description,
    error,
    name,
    disabled,
    onChange,
    multiple = false,
    defaultValues,
    onValuesChange,
    clearable = false,
    onClear,
    class: className,
    style,
    ...rest
  }: SelectProps<Value> = $props();

  const labels = useLabels();
  const options = $derived(listedOptions(givenOptions));

  const control = controllable<Value | undefined>(
    () => rest,
    "value",
    () => rest.value,
    () => defaultValue,
    () => (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const value = $derived(control.current);
  const valuesControl = controllable<readonly Value[], Value[]>(
    () => rest,
    "values",
    () => rest.values ?? [],
    () => defaultValues ?? [],
    () => onValuesChange,
  );
  const values = $derived(valuesControl.current);

  const id = $props.id();
  const valueId = `${id}-value`;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = $derived(error !== undefined);
  const collection = $derived(
    select.collection<SelectOption<Value>>({
      items: [...options],
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
      isItemDisabled: (option) => option.disabled === true,
    }),
  );
  const scroller = createRowScroller();
  const virtual = $derived(isVirtual(options));
  const hiddenOptions = $derived(
    hiddenSelectOptions(
      options,
      virtual,
      multiple ? values : value === undefined ? [] : [value],
      multiple ? (defaultValues ?? []) : defaultValue === undefined ? [] : [defaultValue],
    ),
  );
  const service = useMachine(select.machine, () => ({
    id,
    collection,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual ? scroller.reveal : undefined,
    value: multiple ? [...values] : value === undefined ? [] : [value],
    onValueChange: (details: select.ValueChangeDetails<SelectOption<Value>>) => {
      if (multiple) {
        valuesControl.set(orderedValues(options, details.value as Value[]));
        return;
      }
      const next = details.value[0];
      if (next !== undefined) control.set(next as Value);
    },
    multiple,
    // Several are chosen one after another, so the list stays until the person closes it.
    closeOnSelect: !multiple,
    disabled,
    invalid,
    name,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      // The list keeps this far from the window's edges.
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = $derived(select.connect(service, normalizeProps));
  // The rows' props as they last were while they draw the same, so that a step of the highlight
  // sets the attributes and the handlers of the two rows it moves between, not of every row.
  const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
  // Zag's key handlers read whether a search by typing is under way when the field renders, and
  // a search ends on a timer, which renders nothing: long after a search, Space would still
  // search for a space instead of opening the list or choosing. A handler taken from the
  // machine when the key comes reads it then.
  const current = () => select.connect(service, normalizeProps);
  let hidden = $state<HTMLSelectElement>();
  $effect(() => keepSubmittedAfterReset(hidden, () => current().value));
  // A span: the field is a button, which a <label> cannot point at. A press on it still focuses
  // the field.
  const labelProps = $derived.by(() => {
    const { for: _, ...rest } = api.getLabelProps() as HTMLLabelAttributes;
    return rest as HTMLAttributes<HTMLSpanElement>;
  });
  // A button that opens a list box, rather than Zag's combobox: named by the chosen option and
  // then the label, and described by the help or the error. The error is said there, so the
  // button itself does not claim to be invalid or required.
  const triggerProps = $derived.by(() => {
    const {
      role: _role,
      "aria-invalid": _invalid,
      "aria-required": _required,
      onkeydown: _onKeyDown,
      ...rest
    } = api.getTriggerProps();
    return {
      ...rest,
      // Home and End leave a closed field to the page; Zag would choose the first or the last
      // option.
      onkeydown: (event: KeyboardEvent) => {
        if (!api.open && (event.key === "Home" || event.key === "End")) return;
        (current().getTriggerProps().onkeydown as KeyHandler | undefined)?.(event);
      },
    };
  });
  let positioner = $state<HTMLDivElement>();
  let surface = $state<HTMLDivElement>();
  modalPopover(
    () => api.open,
    () => positioner,
  );
  const present = createPresence(
    () => api.open,
    () => [surface],
  );
  const rows = createVirtualRows(
    scroller,
    () => virtual,
    () => collection.items,
    present,
    () => surface,
    ".acme-select__item",
  );
  const content = $derived.by(() => {
    const { onkeydown: _onKeyDown, ...rest } = api.getContentProps();
    return mergeProps(rest, {
      onkeydown: (event: KeyboardEvent) => {
        keepListKeys(
          event,
          surface,
          virtual
            ? (direction) =>
                pageRowValue(scroller, collection.items, current().highlightedValue, direction)
            : ".acme-select__item:not([data-disabled])",
          (value) => api.setHighlightedValue(value),
        );
        (current().getContentProps().onkeydown as KeyHandler | undefined)?.(event);
      },
    });
  });
</script>

<!-- Merged, so that the app's style joins any the machine writes on the root. -->
<div
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-select", className),
    style,
  })}
>
  <span {...labelProps} class="acme-select__label">{label}</span>
  <div class="acme-select__control">
    <button
      {...triggerProps}
      aria-labelledby={`${valueId} ${labelProps.id}`}
      aria-describedby={invalid ? errorId : description ? descriptionId : undefined}
      class="acme-select__trigger"
    >
      <!-- The chosen option's label alone: the list's rows also hold a description and a check,
           which do not belong in the field. -->
      <span {...api.getValueTextProps()} id={valueId} class="acme-select__value"
        >{(multiple ? selectedLabels(options, values) : api.valueAsString) || placeholder}</span
      >
      <Icon icon={chevronsUpDown} size="sm" class="text-acme-field-placeholder" />
    </button>
    {#if clearable && !disabled && (multiple ? values.length > 0 : value !== undefined)}
      <button
        type="button"
        id={`${id}-clear`}
        aria-label={labels().clear}
        aria-labelledby={`${id}-clear ${labelProps.id}`}
        onclick={(event) => {
          if (multiple) valuesControl.set([]);
          else control.set(undefined);
          onClear?.();
          focusClearedField(event.currentTarget);
        }}
        class="acme-select__clear"
      >
        <Icon icon={circleX} size="sm" />
      </button>
    {/if}
  </div>
  <!-- One line under the box: the help, or the error in its place. The error stays mounted as
       a live region so assistive technology announces it when it appears. -->
  <div class="acme-select__footer">
    {#if !invalid && description}
      <span id={descriptionId} class="acme-select__description">{description}</span>
    {/if}
    <span id={errorId} class="acme-select__error" aria-live="polite">{error}</span>
  </div>
  <!-- What a form submits; in a select of one, the first option stands for no choice. Zag's props
       hide the select from assistive technology, which uses the trigger. A list of very many
       options is taken out of the page's layout, where the browser would measure every option to
       size a field nobody sees: it is submitted and reset all the same, and only the browser's
       autofill passes it by. -->
  <select {...api.getHiddenSelectProps()} bind:this={hidden} hidden={virtual || undefined}>
    {#if !multiple}
      <option value=""></option>
    {/if}
    {#each hiddenOptions as option (option.value)}
      <option value={option.value}>{option.label}</option>
    {/each}
  </select>
  {#if present()}
    <Portal>
      {#if api.open}
        <!-- Takes a press outside, which then only closes the list. The focus stays in the list
         until the list hands it back to the field. -->
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
          class="acme-select__underlay"
          style:--layer-index={underlayLayerStyle(api.getPositionerProps().style)?.[
            "--layer-index"
          ]}
          onmousedown={(event) => event.preventDefault()}
        ></div>
      {/if}
      <div {...api.getPositionerProps()} bind:this={positioner} class="acme-select__positioner">
        <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
        <div {...content} bind:this={surface} hidden={false} class="acme-select__content">
          <div
            {...api.getListProps()}
            style:--acme-rows-before={rows.style?.["--acme-rows-before"]}
            style:--acme-rows-after={rows.style?.["--acme-rows-after"]}
            class="acme-select__list"
          >
            {#each optionSections(rows.items, rows.start, virtual) as section (section.key)}
              <div
                role={section.label === undefined ? "presentation" : "group"}
                aria-labelledby={section.label === undefined
                  ? undefined
                  : optionGroupId(id, section)}
                class="acme-select__group"
              >
                {#if section.label !== undefined}
                  <div id={optionGroupId(id, section)} class="acme-select__group-label">
                    {section.label}
                  </div>
                {/if}
                {#each section.rows as { option, index } (option.value)}
                  {@const ids = selectOptionIds(id, index)}
                  <!-- Named by its label alone, as the field shows it; the help line describes it. -->
                  <div
                    {...keep(`item:${option.value}`, api.getItemProps({ item: option }))}
                    aria-labelledby={ids.label}
                    aria-describedby={option.description ? ids.description : undefined}
                    aria-posinset={rows.count === undefined ? undefined : index + 1}
                    aria-setsize={rows.count}
                    class="acme-select__item"
                  >
                    <span class="acme-select__item-words">
                      <span
                        {...keep(`text:${option.value}`, api.getItemTextProps({ item: option }))}
                        id={ids.label}
                        class="acme-select__item-label">{option.label}</span
                      >
                      {#if option.description}
                        <span id={ids.description} class="acme-select__item-description"
                          >{option.description}</span
                        >
                      {/if}
                    </span>
                    <!-- Unnamed, unlike a Menu's: the option itself reports that it is selected. -->
                    {#if api.getItemState({ item: option }).selected}
                      <Icon icon={check} size="sm" />
                    {/if}
                  </div>
                {/each}
              </div>
            {/each}
          </div>
        </div>
      </div>
    </Portal>
  {/if}
</div>
