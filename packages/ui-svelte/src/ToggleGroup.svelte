<!--
  @component
  A group of related toggle buttons with roving keyboard focus, for formatting toolbars and view
  toggles. Supports single (deselectable) and multiple selection, optional icons, and per-item
  disabled states.
-->
<script module lang="ts">
  import type { ToggleGroupBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { ToggleGroupOption } from "@acme/ui-core";

  export type ToggleGroupProps<Value extends string = string> = ToggleGroupBaseProps<Value> &
    RootProps & {
      onValuesChange?: (values: Value[]) => void;
    };
</script>

<script lang="ts" generics="Value extends string = string">
  import {
    classes,
    rootAttributes,
    TOGGLE_GROUP_PARTS as PARTS,
    toggleGroupMachineProps,
    toggleGroupValues,
  } from "@acme/ui-core";
  import { mergeProps, normalizeProps, useMachine } from "@zag-js/svelte";
  import * as toggleGroup from "@zag-js/toggle-group";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";

  // `values` stays in the rest, where whether it is given at all can be asked.
  let {
    label,
    options,
    defaultValues,
    multiple = false,
    size: givenSize,
    disabled = false,
    name,
    onValuesChange,
    class: className,
    style,
    ...rest
  }: ToggleGroupProps<Value> = $props();

  const defaults = useDefaults("ToggleGroup");
  const size = $derived(givenSize ?? defaults().size ?? "md");
  const control = controllable<readonly Value[], Value[]>(
    () => rest,
    "values",
    () => rest.values ?? [],
    () => defaultValues ?? [],
    () => onValuesChange,
  );
  let root = $state<HTMLDivElement>();
  followFormReset(() => root, control);
  const active = $derived(toggleGroupValues(options, control.current, multiple));
  const id = $props.id();
  const service = useMachine(toggleGroup.machine, () => ({
    id,
    ids: rest.id !== undefined ? { root: rest.id } : undefined,
    ...toggleGroupMachineProps({ multiple, disabled }, active),
    onValueChange: (details: toggleGroup.ValueChangeDetails) => {
      control.set(toggleGroupValues(options, details.value as Value[], multiple));
    },
  }));
  const api = $derived(toggleGroup.connect(service, normalizeProps));
  const iconSize = $derived(size === "sm" ? "sm" : "md");
</script>

<div
  bind:this={root}
  {...mergeProps(api.getRootProps(), {
    ...rootAttributes(rest),
    "aria-label": label,
    class: classes("acme-toggle-group", className),
    style,
  })}
  data-size={size}
>
  {#each options as option (option.value)}
    {@const iconOnly = Boolean(option.iconOnly && option.icon)}
    <button
      {...api.getItemProps({ value: option.value, disabled: option.disabled })}
      aria-label={iconOnly ? option.label : undefined}
      data-icon-only={iconOnly ? "" : undefined}
      class={PARTS.item}
    >
      {#if option.icon}
        <Icon name={option.icon} size={iconSize} class={PARTS.icon} />
      {/if}
      {#if !iconOnly}
        <span class={PARTS.label}>{option.label}</span>
      {/if}
    </button>
  {/each}
  {#if name !== undefined}
    {#each active as value (value)}
      <input type="hidden" {name} {value} />
    {/each}
  {/if}
</div>
