<!--
  @component
  A field for choosing one option from a list by typing part of its name. As the person types, the
  options whose label holds what was typed open under it, those that start with it first, and the
  first is highlighted, so Enter chooses it. Choosing an option calls `onChange`, puts its label in
  the field and closes the list. Text that names no option goes back to the chosen option's label
  when the field is left. When nothing matches, the list says so. Without `value` it keeps its own
  choice, from `defaultValue`.
-->
<script module lang="ts">
  import type { ComboboxBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type ComboboxProps<Value extends string = string> = ComboboxBaseProps<Value> &
    RootProps & {
      onChange?: (value: Value) => void;
    };
</script>

<script lang="ts" generics="Value extends string = string">
  import { space } from "@acme/tokens";
  import {
    COMBOBOX_PARTS as PARTS,
    classes,
    createItemPropsCache,
    keepMatchedHighlight,
    matchOptions,
    readCssPx,
    rootAttributes,
    type SelectOption,
    selectOptionIds,
  } from "@acme/ui-core";
  import * as combobox from "@zag-js/combobox";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import { untrack } from "svelte";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import Icon from "./Icon.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Portal from "./Portal.svelte";

  let {
    label,
    options,
    defaultValue,
    placeholder,
    description,
    error,
    name,
    disabled,
    onChange,
    emptyLabel,
    class: className,
    style,
    ...rest
  }: ComboboxProps<Value> = $props();

  const labels = useLabels();
  const control = controllable<Value | undefined, Value>(
    () => rest,
    "value",
    () => rest.value,
    () => defaultValue,
    () => onChange,
  );
  const value = $derived(control.current);
  let root = $state<HTMLDivElement>();
  followFormReset(() => root, control);

  const id = $props.id();
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const invalid = $derived(error !== undefined);
  // What the person typed, which narrows the list. Choosing an option puts its label in the field
  // without narrowing it, so the list opens on every option again.
  let query = $state("");
  const shown = $derived(matchOptions(options, query));
  const collection = $derived(
    combobox.collection<SelectOption<Value>>({
      items: shown,
      itemToValue: (option) => option.value,
      itemToString: (option) => option.label,
    }),
  );
  const service = useMachine(combobox.machine, () => ({
    id,
    collection,
    value: value === undefined ? [] : [value],
    onValueChange: (details: combobox.ValueChangeDetails<SelectOption<Value>>) => {
      const next = details.value[0];
      if (next !== undefined) control.set(next as Value);
    },
    onInputValueChange: (details: combobox.InputValueChangeDetails) => {
      if (details.reason === "input-change") query = details.inputValue;
    },
    onOpenChange: (details: combobox.OpenChangeDetails) => {
      if (!details.open) query = "";
    },
    // The first match is highlighted as the person types, so Enter chooses it.
    inputBehavior: "autohighlight" as const,
    selectionBehavior: "replace" as const,
    openOnClick: true,
    disabled,
    invalid,
    placeholder,
    positioning: {
      placement: "bottom-start" as const,
      gutter: readCssPx(null, "--acme-space-1", space[1]),
      sameWidth: true,
      overflowPadding: readCssPx(null, "--acme-space-3", space[3]),
    },
  }));
  const api = $derived(combobox.connect(service, normalizeProps));
  $effect.pre(() => {
    void api.open;
    void api.highlightedValue;
    void shown;
    untrack(() => keepMatchedHighlight(api, shown));
  });
  // The rows' props as they last were while they draw the same, so that a step of the highlight
  // sets the attributes and the handlers of the two rows it moves between, not of every row.
  const keep = createItemPropsCache();
  // Zag puts the chosen label back only when the list closes by a press outside; after Escape,
  // text that names no option would stay in a field that has left it.
  const input = $derived(
    mergeProps(api.getInputProps(), {
      onblur: () => {
        const chosen = options.find((option) => option.value === value)?.label ?? "";
        const now = combobox.connect(service, normalizeProps);
        if (now.inputValue !== chosen) now.setInputValue(chosen, "script");
      },
    }),
  );
</script>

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
    <input
      {...input}
      aria-describedby={invalid ? errorId : description ? descriptionId : undefined}
      class={PARTS.input}
    />
    <Icon name="chevrons-up-down" size="sm" class={PARTS.icon} />
  </div>
  <div class={PARTS.footer}>
    {#if !invalid && description}
      <span id={descriptionId} class={PARTS.description}>{description}</span>
    {/if}
    <span id={errorId} class={PARTS.error} aria-live="polite">{error}</span>
  </div>
  <!-- What a form submits: the option's value, where the field holds its label. -->
  {#if name !== undefined}
    <input type="hidden" {name} value={value ?? ""} />
  {/if}
  <Portal>
    <div {...api.getPositionerProps()} class={PARTS.positioner}>
      <!-- Zag hides it while closed. It goes at once, with no animation out: it comes and goes as
           the person types. -->
      <div {...api.getContentProps()} class={PARTS.content}>
        <!-- Keep the live region mounted so screen readers announce "No matches" when the filter
             empties, and keep the listbox mounted so aria-controls never dangles. -->
        <div {...api.getEmptyProps()} class={shown.length === 0 ? PARTS.empty : "sr-only"}>
          {shown.length === 0 ? (emptyLabel ?? labels().noMatches) : ""}
        </div>
        <div {...api.getListProps()} hidden={shown.length === 0} class={PARTS.list}>
          {#each shown as option, index (option.value)}
            {@const ids = selectOptionIds(id, index)}
            <div
              {...keep(`item:${option.value}`, api.getItemProps({ item: option }))}
              aria-labelledby={ids.label}
              aria-describedby={option.description ? ids.description : undefined}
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
                <Icon name="check" size="sm" />
              {/if}
            </div>
          {/each}
        </div>
      </div>
    </div>
  </Portal>
</div>
