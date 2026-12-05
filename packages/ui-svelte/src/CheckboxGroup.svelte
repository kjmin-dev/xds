<script module lang="ts">
  import type { CheckboxGroupBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";
  export type { CheckboxOption } from "@acme/ui-core";
  export type CheckboxGroupProps<Value extends string = string> = CheckboxGroupBaseProps<Value> &
    RootProps & { onValuesChange?: (values: Value[]) => void };
</script>

<script lang="ts" generics="Value extends string = string">
  import {
    checkboxGroupDescription,
    checkboxGroupValues,
    classes,
    rootAttributes,
  } from "@acme/ui-core";
  import { controllable, followFormReset } from "./controllable.svelte.ts";
  import { keepChecked } from "./controlled.ts";
  let {
    label,
    options,
    defaultValues,
    description,
    error,
    disabled,
    name,
    onValuesChange,
    class: className,
    style,
    ...rest
  }: CheckboxGroupProps<Value> = $props();
  const control = controllable<readonly Value[], Value[]>(
    () => rest,
    "values",
    () => rest.values ?? [],
    () => defaultValues ?? [],
    () => onValuesChange,
  );
  let root = $state<HTMLFieldSetElement>();
  followFormReset(() => root, control);
  const id = $props.id();
  const help = $derived(error ?? description);
</script>

<fieldset
  {...rootAttributes(rest)}
  bind:this={root}
  {disabled}
  aria-describedby={help ? `${id}-help` : undefined}
  class={classes("acme-checkbox-group", className)}
  {style}
>
  <legend class="acme-checkbox-group__label">{label}</legend>
  <div class="acme-checkbox-group__options">
    {#each options as option, index (option.value)}<label class="acme-checkbox-group__option">
        <input
          type="checkbox"
          class="acme-checkbox-group__input"
          {name}
          value={option.value}
          checked={control.current.includes(option.value)}
          defaultChecked={(control.controlled ? control.current : (defaultValues ?? [])).includes(
            option.value,
          )}
          disabled={disabled || option.disabled}
          aria-labelledby={`${id}-${index}`}
          aria-describedby={checkboxGroupDescription(id, index, option.description, help)}
          aria-invalid={error !== undefined || undefined}
          onchange={(event) => {
            control.set(
              checkboxGroupValues(
                options,
                control.current,
                option.value,
                event.currentTarget.checked,
              ),
            );
            keepChecked(event.currentTarget, () => control.current.includes(option.value));
          }}
        /><span class="acme-checkbox-group__box" aria-hidden="true"
          ><svg viewBox="0 0 16 16" fill="none"
            ><path
              d="m3.5 8.5 3 3 6-7"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg
          ></span
        >
        <span
          ><span id={`${id}-${index}`}>{option.label}</span>{#if option.description}<span
              id={`${id}-${index}-description`}
              class="acme-checkbox-group__description">{option.description}</span
            >{/if}</span
        >
      </label>{/each}
  </div>
  <div aria-live="polite">
    {#if help}<span
        id={`${id}-help`}
        class={error !== undefined
          ? "acme-checkbox-group__error"
          : "acme-checkbox-group__description"}>{help}</span
      >{/if}
  </div>
</fieldset>
