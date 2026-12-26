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
    moveRovingFocus,
    rootAttributes,
    TOGGLE_GROUP_PARTS as PARTS,
    toggleGroupNextValues,
    toggleGroupTabStop,
    toggleGroupValues,
  } from "@acme/ui-core";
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
  let focused = $state<Value | undefined>(undefined);
  const tabStop = $derived(toggleGroupTabStop(options, active, focused, disabled));
  const iconSize = $derived(size === "sm" ? "sm" : "md");
</script>

<div
  bind:this={root}
  {...rootAttributes(rest)}
  role="group"
  aria-label={label}
  class={classes("acme-toggle-group", className)}
  {style}
  data-size={size}
  data-disabled={disabled ? "" : undefined}
  data-multiple={multiple ? "" : undefined}
>
  {#each options as option (option.value)}
    {@const itemDisabled = disabled || Boolean(option.disabled)}
    {@const pressed = active.includes(option.value)}
    {@const iconOnly = Boolean(option.iconOnly && option.icon)}
    <button
      type="button"
      disabled={itemDisabled}
      aria-pressed={pressed}
      data-pressed={pressed ? "" : undefined}
      data-disabled={itemDisabled ? "" : undefined}
      tabindex={itemDisabled ? -1 : option.value === tabStop ? 0 : -1}
      aria-label={iconOnly ? option.label : undefined}
      data-icon-only={iconOnly ? "" : undefined}
      class={PARTS.item}
      onfocus={() => {
        if (!itemDisabled) focused = option.value;
      }}
      onclick={() => {
        if (!itemDisabled) {
          control.set(toggleGroupNextValues(options, active, option.value, multiple));
        }
      }}
      onkeydown={(event) => {
        if (!itemDisabled && moveRovingFocus(root, `.${PARTS.item}`, event.currentTarget, event)) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      {#if option.icon}
        <Icon icon={option.icon} size={iconSize} class={PARTS.icon} />
      {/if}
      {#if !iconOnly}
        <span class={PARTS.label}>{option.label}</span>
      {/if}
    </button>
  {/each}
  {#if name !== undefined}
    {#each active as value (value)}
      <input type="hidden" {name} {value} {disabled} />
    {/each}
  {/if}
</div>
