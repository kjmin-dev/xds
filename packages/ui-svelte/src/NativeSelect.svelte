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
  import { classes, NATIVE_SELECT_PARTS, rootAttributes, rootPart } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";

  let {
    label,
    options,
    value,
    placeholder,
    size: ownSize,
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
  let internal = $state<string | undefined>(undefined);
  const size = $derived(ownSize ?? defaults().size ?? "md");
  const resolvedValue = $derived(
    value !== undefined ? value : (internal ?? (placeholder ? "" : (options[0]?.value ?? ""))),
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
      id={selectId}
      class={NATIVE_SELECT_PARTS.select}
      value={resolvedValue}
      {disabled}
      aria-invalid={error ? "true" : undefined}
      aria-describedby={error ? errorId : undefined}
      onchange={(event) => {
        const next = event.currentTarget.value;
        if (value === undefined) internal = next;
        onChange?.(next);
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
