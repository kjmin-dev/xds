<!--
  @component
  A field for choosing one option, or with `multiple` any number of options shown as removable
  tags, from a list by typing part of its name. As the person types, the options whose label holds
  what was typed open under it, those that start with it first, and the first is highlighted, so
  Enter chooses it. Text that names no option goes back to the chosen option's label (or empties
  for `multiple`) when the field is left. When nothing matches, the list says so. Without `value`
  (or `values`) it keeps its own choice, from `defaultValue` (or `defaultValues`).
-->
<script module lang="ts">
  import type { ComboboxBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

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
</script>

<script lang="ts" generics="Value extends string = string">
  import { space } from "@acme/tokens";
  import { check, chevronsUpDown, circleX, x } from "@acme/tokens/icons";
  import {
    asksToCreate,
    COMBOBOX_PARTS as PARTS,
    classes,
    comboboxOrderedValues,
    comboboxRemoveTagLabel,
    comboboxSelectedOptions,
    createItemPropsCache,
    createOptionScroller,
    isVirtual,
    onFormReset,
    readCssPx,
    rootAttributes,
    type SelectOption,
    selectOptionIds,
    shouldRemoveLastComboboxTag,
    syncComboboxInput,
    VIRTUAL_ROW_PROPS_KEPT,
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
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import { controllable } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";
  import { createVirtualRows } from "./virtual-rows.svelte.ts";

  // `value` and `values` stay in the rest, where whether they are given at all can be asked.
  let {
    label,
    options,
    defaultValue,
    multiple = false,
    defaultValues,
    placeholder,
    description,
    error,
    name,
    disabled = false,
    onChange,
    onValuesChange,
    emptyLabel,
    clearable = false,
    onClear,
    filter = true,
    loading = false,
    onQueryChange,
    onCreate,
    class: className,
    style,
    ...rest
  }: ComboboxProps<Value> = $props();

  const labels = useLabels();
  const singleControl = controllable<Value | undefined>(
    () => rest,
    "value",
    () => rest.value,
    () => defaultValue,
    () => (next) => {
      if (next !== undefined) onChange?.(next);
    },
  );
  const multiControl = controllable<readonly Value[], Value[]>(
    () => rest,
    "values",
    () => rest.values ?? [],
    () => defaultValues ?? [],
    () => onValuesChange,
  );
  const value = $derived(singleControl.current);
  let root = $state<HTMLDivElement>();

  // What the chosen options were, for an app that lists only the answers to a search.
  const known = new Map<string, SelectOption<Value>>();
  const all = $derived(
    comboboxKnownOptions(
      options,
      multiple ? multiControl.current : value === undefined ? [] : [value],
      known,
      filter,
    ),
  );
  const ordered = $derived(multiple ? comboboxOrderedValues(all, multiControl.current) : []);
  const selectedTags = $derived(multiple ? comboboxSelectedOptions(all, ordered) : []);

  const id = $props.id();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = $derived(error !== undefined);
  // What the person typed, which narrows the list. Choosing an option puts its label in the field
  // without narrowing it, so the list opens on every option again.
  let query = $state("");
  const tellQuery = createQueryTeller();
  // What was typed last, which stays as the list closes: that comes before the machine says what
  // was chosen.
  let typed = "";
  const setQuery = (next: string) => {
    query = next;
    tellQuery(next, onQueryChange);
  };
  const listed = $derived(comboboxOptions(options, query, filter));
  // Not while the options are on their way: the one that is typed may be among them.
  const creates = $derived(onCreate !== undefined && !loading);
  const shown = $derived(
    creates ? withCreateOption(listed, filter ? [] : all, query, labels().createOption) : listed,
  );
  const lines = $derived(optionLines(shown));
  const collection = $derived(
    combobox.collection<SelectOption<Value>>({
      items: shown,
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
      isItemDisabled: (option) => option.disabled === true,
    }),
  );
  const scroller = createOptionScroller();
  // By all the options, not the ones that match: the list is drawn one way however far what
  // the person typed has narrowed it.
  const virtual = $derived(isVirtual(options));
  // It chooses nothing: the app does, once it has the option. The machine puts the row's own words
  // in the field after this, so what the field has then is put back a moment later.
  const create = () => {
    onCreate?.(typed.trim());
    setQuery("");
    queueMicrotask(() => {
      combobox.connect(service, normalizeProps).setInputValue(chosenLabel, "script");
    });
  };
  const service = useMachine(combobox.machine, () => ({
    id,
    // The machine scrolls to the highlighted row by finding it in the page, where a list that
    // draws only the rows in view may not have it.
    scrollToIndexFn: virtual
      ? (details: combobox.ScrollToIndexDetails) => revealOptionLine(scroller, lines, details)
      : revealRow,
    ids: rest.id !== undefined ? { root: rest.id } : undefined,
    collection,
    multiple,
    closeOnSelect: !multiple,
    value: multiple ? [...ordered] : value === undefined ? [] : [value],
    onValueChange: (details: combobox.ValueChangeDetails<SelectOption<Value>>) => {
      if (asksToCreate(details.value)) {
        create();
        return;
      }
      for (const item of details.items) known.set(item.value, item);
      if (multiple) {
        const chosen = details.value as Value[];
        multiControl.set(
          comboboxOrderedValues(comboboxKnownOptions(options, chosen, known, filter), chosen),
        );
        setQuery("");
        return;
      }
      const next = details.value[0];
      if (next !== undefined) singleControl.set(next as Value);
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
    selectionBehavior: multiple ? ("clear" as const) : ("replace" as const),
    openOnClick: true,
    disabled,
    invalid,
    placeholder: multiple && selectedTags.length > 0 ? undefined : placeholder,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = $derived(combobox.connect(service, normalizeProps));
  // The rows' props as they last were while they draw the same, so that a step of the highlight
  // sets the attributes and the handlers of the two rows it moves between, not of every row.
  const keep = createItemPropsCache(VIRTUAL_ROW_PROPS_KEPT);
  let content = $state<HTMLDivElement>();
  const rows = createVirtualRows(
    scroller,
    () => virtual,
    () => lines,
    () => api.open,
    () => content,
    `.${PARTS.groupLabel}, .${PARTS.item}`,
  );
  // Zag puts the chosen label back only when the list closes by a press outside; after Escape,
  // text that names no option would stay in a field that has left it.
  const chosenLabel = $derived(
    multiple ? "" : (all.find((option) => option.value === value)?.label ?? ""),
  );
  $effect(() => {
    void api.open;
    void api.inputValue;
    const label = chosenLabel;
    if (!filter) untrack(() => keepChosenLabel(api, label));
  });
  $effect(() =>
    onFormReset(root, () => {
      setQuery("");
      const isControlledField = multiple ? multiControl.controlled : singleControl.controlled;
      if (!isControlledField) {
        if (multiple) {
          multiControl.reset();
          combobox.connect(service, normalizeProps).setInputValue("", "script");
        } else {
          singleControl.reset();
        }
      } else {
        syncComboboxInput(root, chosenLabel);
        if (multiple) combobox.connect(service, normalizeProps).setInputValue("", "script");
      }
    }),
  );
  const input = $derived(
    mergeProps(api.getInputProps(), {
      onblur: () => {
        const now = combobox.connect(service, normalizeProps);
        if (now.inputValue !== chosenLabel) now.setInputValue(chosenLabel, "script");
        if (multiple) setQuery("");
      },
      onkeydown: (event: KeyboardEvent) => {
        if (
          multiple &&
          !disabled &&
          shouldRemoveLastComboboxTag(event) &&
          (event.currentTarget as HTMLInputElement | null)?.value === "" &&
          ordered.length > 0
        ) {
          multiControl.set(ordered.slice(0, -1));
        }
      },
    }),
  );
  function removeTag(itemValue: Value) {
    multiControl.set(ordered.filter((item) => item !== itemValue));
    root?.querySelector<HTMLInputElement>("input.acme-combobox__input")?.focus();
  }
</script>

{#snippet inputElement()}
  <input
    {...input}
    aria-describedby={invalid ? errorId : description ? descriptionId : undefined}
    class={PARTS.input}
  />
{/snippet}

<!-- Merged, so that the app's style joins any the machine writes on the root. -->
<div
  bind:this={root}
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    class: classes("acme-combobox", className),
    style,
  })}
>
  <label {...api.getLabelProps()} class={PARTS.label}>{label}</label>
  <div {...api.getControlProps()} class={PARTS.control}>
    {#if multiple}
      <div class={PARTS.tags}>
        {#each selectedTags as option (option.value)}
          <span class={PARTS.tag}>
            <span class={PARTS.tagLabel}>{option.label}</span>
            <button
              type="button"
              {disabled}
              aria-label={comboboxRemoveTagLabel(labels(), option.label)}
              onclick={() => removeTag(option.value)}
              class={PARTS.tagRemove}
            >
              <Icon icon={x} size="xs" />
            </button>
          </span>
        {/each}
        {@render inputElement()}
      </div>
    {:else}
      {@render inputElement()}
    {/if}
    {#if clearable && !disabled && (multiple ? ordered.length > 0 : value !== undefined)}
      <button
        type="button"
        id={`${id}-clear`}
        aria-label={labels().clear}
        aria-labelledby={`${id}-clear ${api.getLabelProps().id}`}
        onclick={(event) => {
          if (multiple) multiControl.set([]);
          else singleControl.set(undefined);
          setQuery("");
          onClear?.();
          api.setInputValue("", "script");
          focusClearedField(event.currentTarget);
        }}
        class={PARTS.clear}
      >
        <Icon icon={circleX} size="sm" />
      </button>
    {/if}
    <Icon icon={chevronsUpDown} size="sm" class={PARTS.icon} />
  </div>
  <div class={PARTS.footer}>
    {#if !invalid && description}
      <span id={descriptionId} class={PARTS.description}>{description}</span>
    {/if}
    <span id={errorId} class={PARTS.error} aria-live="polite">{error}</span>
  </div>
  <!-- What a form submits: the option's value(s), where the field holds labels. -->
  {#if name !== undefined}
    {#if multiple}
      {#each ordered as item (item)}
        <input type="hidden" {name} value={item} {disabled} />
      {/each}
    {:else}
      <input type="hidden" {name} value={value ?? ""} {disabled} />
    {/if}
  {/if}
  <Portal>
    <div {...api.getPositionerProps()} class={PARTS.positioner}>
      <!-- Zag hides it while closed. It goes at once, with no animation out: it comes and goes as
           the person types. -->
      <div {...api.getContentProps()} bind:this={content} class={PARTS.content}>
        <!-- Keep the live region mounted so screen readers announce "No matches" when the filter
             empties, and keep the listbox mounted so aria-controls never dangles. -->
        <div {...api.getEmptyProps()} class={shown.length === 0 ? PARTS.empty : "sr-only"}>
          {shown.length > 0
            ? ""
            : loading
              ? labels().stateLoading
              : (emptyLabel ?? labels().noMatches)}
        </div>
        <div
          {...api.getListProps()}
          aria-multiselectable={multiple || undefined}
          aria-busy={loading || undefined}
          hidden={shown.length === 0}
          data-virtual={virtual ? "" : undefined}
          style:--acme-rows-before={rows.style?.["--acme-rows-before"]}
          style:--acme-rows-after={rows.style?.["--acme-rows-after"]}
          class={PARTS.list}
        >
          {#if api.open}
            {#each optionSections(rows.items, isCreateOption) as section (section.key)}
              <div {...optionGroupProps(id, section)} class={PARTS.group}>
                {#if section.named !== undefined}
                  <div
                    id={optionGroupId(id, section.named)}
                    data-row="heading"
                    class={PARTS.groupLabel}
                  >
                    {section.label}
                  </div>
                {/if}
                {#each section.rows as { option, index } (option.value)}
                  {@const ids = selectOptionIds(id, index)}
                  <div
                    {...keep(`item:${option.value}`, api.getItemProps({ item: option }))}
                    aria-labelledby={ids.label}
                    aria-describedby={option.description ? ids.description : undefined}
                    aria-posinset={virtual ? index + 1 : undefined}
                    aria-setsize={virtual ? shown.length : undefined}
                    class={PARTS.item}
                  >
                    <span class={PARTS.itemWords}>
                      <span
                        {...keep(`text:${option.value}`, api.getItemTextProps({ item: option }))}
                        id={ids.label}
                        class={PARTS.itemLabel}>{option.label}</span
                      >
                      {#if option.description}
                        <span id={ids.description} class={PARTS.itemDescription}
                          >{option.description}</span
                        >
                      {/if}
                    </span>
                    {#if api.getItemState({ item: option }).selected}
                      <Icon icon={check} size="sm" />
                    {/if}
                  </div>
                {/each}
              </div>
            {/each}
          {/if}
        </div>
      </div>
    </div>
  </Portal>
</div>
