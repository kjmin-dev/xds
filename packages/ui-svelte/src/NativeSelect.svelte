<!--
  @component
  A labelled native `<select>`: the browser and the system draw its list. Without `value` it keeps
  its own, from its placeholder or its first option.
-->
<script module lang="ts">
  import type { NativeSelectBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { NativeSelectOption, NativeSelectSize } from "@acme/ui-core";

  export type NativeSelectProps = NativeSelectBaseProps &
    RootProps & {
      onChange?: (value: string) => void;
    };
</script>

<script lang="ts">
  import { chevronDown } from "@acme/tokens/icons";
  import {
    classes,
    NATIVE_SELECT_PARTS,
    nativeSelectDefault,
    onFormReset,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { controllable } from "./controllable.svelte.ts";
  import { keepValue } from "./controlled.ts";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";

  // `value` stays in the rest props, which tell whether the app gives it at all.
  let {
    label,
    options,
    placeholder,
    size: ownSize,
    name,
    disabled = false,
    error,
    onChange,
    class: className,
    style,
    ...rest
  }: NativeSelectProps = $props();

  const defaults = useDefaults("NativeSelect");
  const selectId = $props.id();
  const errorId = `${selectId}-error`;
  const size = $derived(ownSize ?? defaults().size ?? "md");
  const initial = () => nativeSelectDefault(options, placeholder);
  const value = controllable(
    () => rest,
    "value",
    () => rest.value ?? initial(),
    initial,
    () => onChange,
  );
  let select = $state<HTMLSelectElement>();
  // Its form puts a select back to the browser's own default, not to what is shown here.
  $effect(() =>
    onFormReset(select, () => {
      value.reset();
      if (select) keepValue(select, () => value.current);
    }),
  );
</script>

<div
  {...rootAttributes(rest)}
  class={classes(rootPart("NativeSelect"), className)}
  {style}
  data-size={size}
  data-invalid={error ? "true" : undefined}
>
  <label for={selectId} class={NATIVE_SELECT_PARTS.label}>{label}</label>
  <div class={NATIVE_SELECT_PARTS.control}>
    <select
      bind:this={select}
      id={selectId}
      class={NATIVE_SELECT_PARTS.select}
      value={value.current}
      {name}
      {disabled}
      aria-invalid={error ? "true" : undefined}
      aria-describedby={error ? errorId : undefined}
      onchange={(event) => {
        value.set(event.currentTarget.value);
        keepValue(event.currentTarget, () => value.current);
      }}
    >
      {#if placeholder}
        <option value="" disabled>{placeholder}</option>
      {/if}
      {#each options as opt (opt.value)}
        <option value={opt.value} disabled={opt.disabled}>{opt.label}</option>
      {/each}
    </select>
    <span class={NATIVE_SELECT_PARTS.chevron} aria-hidden="true">
      <Icon icon={chevronDown} size="sm" />
    </span>
  </div>
  {#if error}
    <p id={errorId} role="alert" class={NATIVE_SELECT_PARTS.error}>{error}</p>
  {/if}
</div>
